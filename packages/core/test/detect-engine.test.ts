// SPDX-License-Identifier: Apache-2.0
import { createHash, createPrivateKey, createPublicKey } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { createEngine, defaultEngineLimits } from "../src/engine.ts";
import type { Snapshot } from "../src/index.ts";

const fixture = (name: string): Uint8Array =>
  new Uint8Array(readFileSync(join(import.meta.dirname, "fixtures/der", name)));
const keyFile = (name: string): string =>
  readFileSync(join(import.meta.dirname, "../../../corpus/keys", name), "utf8");

function pem(label: string, der: Uint8Array): string {
  const body =
    Buffer.from(der)
      .toString("base64")
      .match(/.{1,64}/gu) ?? [];
  return [`-----BEGIN ${label}-----`, ...body, `-----END ${label}-----`].join(
    "\n",
  );
}

const certificate = fixture("certificate.der");
const certPem = pem("CERTIFICATE", certificate);
const text = (value: string): Uint8Array => new TextEncoder().encode(value);

async function analyse(
  ...inputs: readonly (readonly [string, Uint8Array])[]
): Promise<Snapshot> {
  const engine = createEngine({
    crypto: globalThis.crypto,
    now: () => new Date("2027-01-01T00:00:00Z"),
  });
  const snapshot = await engine.addInputs(
    inputs.map(([name, bytes]) => ({ name, kind: "file" as const, bytes })),
  );
  // These tests are about detection. The P-256 CAs of the fixtures would add
  // algorithm findings (sprint 9), which algorithms.test.ts covers.
  return {
    ...snapshot,
    findings: snapshot.findings.filter(
      (finding) => !finding.code.startsWith("ALG."),
    ),
  };
}

const codes = (snapshot: Snapshot): string[] =>
  snapshot.findings.map((finding) => finding.code).sort();

/** Every byte sequence reachable from the snapshot, as hex. */
function allBytes(value: unknown, out: string[] = []): string[] {
  if (value instanceof Uint8Array) {
    out.push(Buffer.from(value).toString("hex"));
  } else if (typeof value === "string") {
    out.push(value.toLowerCase());
  } else if (Array.isArray(value)) {
    value.forEach((entry) => allBytes(entry, out));
  } else if (typeof value === "object" && value !== null) {
    Object.values(value).forEach((entry) => allBytes(entry, out));
  }
  return out;
}

describe("detection through the engine", () => {
  test("a PEM bundle becomes one sequence of fragments and objects", async () => {
    const snapshot = await analyse(["bundle.pem", text(`${certPem}\n`)]);
    expect(snapshot.inputs[0]).toMatchObject({ container: "pem" });
    expect(snapshot.fragments).toHaveLength(1);
    expect(snapshot.fragments[0]).toMatchObject({
      encoding: "pem",
      detectedType: "certificate",
      location: {
        kind: "pem-block",
        index: 0,
        label: "CERTIFICATE",
        lineStart: 1,
      },
    });
    const object = snapshot.objects[0];
    expect(object).toMatchObject({ kind: "certificate", version: 3 });
    const id = Buffer.from(
      await crypto.subtle.digest("SHA-256", new Uint8Array(certificate)),
    ).toString("hex");
    expect(object?.id).toBe(`sha256:${id}`);
    expect(snapshot.findings).toEqual([]);
  });

  test("a Vault response names roles and merges repeated certificates silently", async () => {
    const response = {
      request_id: "r",
      data: {
        certificate: certPem,
        issuing_ca: certPem,
        ca_chain: [certPem],
        private_key: keyFile("ec-p256.key.pem"),
        private_key_type: "ec",
        serial_number: "10:01",
      },
    };
    const snapshot = await analyse([
      "vault.json",
      text(JSON.stringify(response)),
    ]);
    expect(snapshot.inputs[0]?.container).toBe("vault-json");
    expect(snapshot.fragments.map((fragment) => fragment.location)).toEqual([
      { kind: "json", path: "data.certificate", vaultRole: "certificate" },
      { kind: "json", path: "data.issuing_ca", vaultRole: "issuing_ca" },
      { kind: "json", path: "data.ca_chain[0]", vaultRole: "ca_chain" },
      { kind: "json", path: "data.private_key", vaultRole: "private_key" },
    ]);
    expect(snapshot.objects.map((object) => object.kind)).toEqual([
      "certificate",
      "private-key",
    ]);
    expect(snapshot.objects[0]?.occurrences).toHaveLength(3);
    expect(codes(snapshot)).toEqual(["INPUT.PRIVATE_KEY"]);
  });

  test("reports a certificate repeated inside one bundle", async () => {
    const snapshot = await analyse([
      "chain.pem",
      text(`${certPem}\n${certPem}\n`),
    ]);
    expect(codes(snapshot)).toEqual(["CHAIN.DUPLICATE"]);
    const [duplicate] = snapshot.findings;
    expect(
      duplicate?.refs.map((ref) => ref.kind === "fragment" && ref.id),
    ).toEqual([snapshot.fragments[1]?.id, snapshot.fragments[0]?.id]);
  });

  test("reads keys in every format and derives the same id from the public key", async () => {
    const snapshot = await analyse(
      ["pkcs8.pem", text(keyFile("ec-p256.key.pem"))],
      ["sec1.pem", text(pem("EC PRIVATE KEY", fixture("sec1-ec.der")))],
      ["rsa.pem", text(pem("RSA PRIVATE KEY", fixture("pkcs1-rsa.der")))],
      ["ed.pem", text(keyFile("ed25519.key.pem"))],
    );
    const keys = snapshot.objects.filter(
      (object) => object.kind === "private-key",
    );
    expect(keys).toHaveLength(3);
    const [ec, rsa, ed] = keys;
    expect(ec).toMatchObject({
      algorithm: "ec",
      params: { curve: "P-256" },
      publicKeySource: "embedded",
      format: "pkcs8",
    });
    expect(ec?.occurrences).toHaveLength(2); // PKCS#8 and SEC1 are one key
    // The id is the SHA-256 of the SubjectPublicKeyInfo OpenSSL derives.
    const spki = Buffer.from(
      await crypto.subtle.digest(
        "SHA-256",
        new Uint8Array(fixture("spki-ec.der")),
      ),
    ).toString("hex");
    expect(ec?.id).toBe(`key:${spki}`);
    expect(rsa).toMatchObject({
      algorithm: "rsa",
      params: { bits: 2048 },
      publicKey: { rsa: { bits: 2048, exponent: "65537" } },
    });
    // OpenSSL writes Ed25519 PKCS#8 v1, without the public key: derived (S-03-3).
    const edSpki = createPublicKey(
      createPrivateKey(keyFile("ed25519.key.pem")),
    ).export({ type: "spki", format: "der" });
    expect(ed).toMatchObject({
      algorithm: "ed25519",
      publicKeySource: "derived",
      id: `key:${createHash("sha256").update(edSpki).digest("hex")}`,
    });
    // Imported as non-extractable CryptoKeys (S-03-4).
    expect(keys.map((key) => key.importable)).toEqual([true, true, true]);
  });

  test("derives the public key of a SEC1 key that lacks it", async () => {
    // ECPrivateKey without the optional [1] publicKey.
    const sec1 = fixture("sec1-ec.der");
    const withoutPublic = new Uint8Array([
      0x30,
      0x31,
      ...sec1.subarray(2, 2 + 3 + 2 + 32 + 2 + 10),
    ]);
    const snapshot = await analyse([
      "bare.pem",
      text(pem("EC PRIVATE KEY", withoutPublic)),
    ]);
    const spki = createHash("sha256")
      .update(fixture("spki-ec.der"))
      .digest("hex");
    expect(snapshot.objects).toMatchObject([
      {
        kind: "private-key",
        id: `key:${spki}`,
        publicKeySource: "derived",
        importable: true,
      },
    ]);
  });

  test("recognises encrypted keys without keeping them", async () => {
    const legacy = [
      "-----BEGIN RSA PRIVATE KEY-----",
      "Proc-Type: 4,ENCRYPTED",
      "DEK-Info: AES-128-CBC,00112233445566778899AABBCCDDEEFF",
      "",
      "c2VjcmV0IGJ5dGVzIG9mIGFuIGVuY3J5cHRlZCBrZXk=",
      "-----END RSA PRIVATE KEY-----",
    ].join("\n");
    const engine = createEngine({ crypto: globalThis.crypto });
    const snapshot = await engine.addInputs([
      {
        name: "enc.pem",
        kind: "file",
        bytes: text(
          pem("ENCRYPTED PRIVATE KEY", fixture("pkcs8-encrypted.der")),
        ),
      },
      { name: "legacy.pem", kind: "file", bytes: text(legacy) },
    ]);
    expect(codes(snapshot)).toEqual([
      "INPUT.ENCRYPTED_KEY",
      "INPUT.ENCRYPTED_KEY",
      // Without a public key nothing can be compared (S-06-3).
      "MATCH.KEY_CHECK_UNAVAILABLE",
      "MATCH.KEY_CHECK_UNAVAILABLE",
    ]);
    expect(snapshot.objects).toMatchObject([
      { format: "pkcs8-encrypted", publicKeySource: "unavailable" },
      { format: "pem-encrypted", algorithm: "rsa" },
    ]);
    expect(engine.keyVaultSize()).toBe(0);
  });

  test("no snapshot contains the bytes of a private key", async () => {
    // The secret parts of each key, read independently by Node: EC and
    // Ed25519 private value, RSA d, p and q. Public parts may appear, e.g.
    // the EC public key inside a certificate.
    const secretOf = (
      der: Uint8Array,
      type: "pkcs8" | "pkcs1" | "sec1",
    ): string[] => {
      const jwk = createPrivateKey({
        key: Buffer.from(der),
        format: "der",
        type,
      }).export({
        format: "jwk",
      });
      return [jwk.d, jwk.p, jwk.q]
        .filter((part): part is string => part !== undefined)
        .map((part) => Buffer.from(part, "base64url").toString("hex"));
    };
    const secrets = [
      ...secretOf(fixture("pkcs8-ec.der"), "pkcs8"),
      ...secretOf(fixture("pkcs1-rsa.der"), "pkcs1"),
      ...secretOf(fixture("sec1-ec.der"), "sec1"),
      ...secretOf(fixture("pkcs8-ed25519.der"), "pkcs8"),
      // Encrypted keys are not read at all; none of their bytes may appear.
      Buffer.from(fixture("pkcs8-encrypted.der")).toString("hex"),
    ];
    const engine = createEngine({ crypto: globalThis.crypto });
    const bundle = [
      pem("PRIVATE KEY", fixture("pkcs8-ec.der")),
      certPem,
      pem("RSA PRIVATE KEY", fixture("pkcs1-rsa.der")),
    ].join("\n");
    const snapshot = await engine.addInputs([
      {
        name: "pem_bundle.json",
        kind: "file",
        bytes: text(
          JSON.stringify({
            data: {
              certificate: bundle,
              private_key: pem("PRIVATE KEY", fixture("pkcs8-ec.der")),
              serial_number: "1",
            },
          }),
        ),
      },
      { name: "sec1.der", kind: "file", bytes: fixture("sec1-ec.der") },
      { name: "ed.der", kind: "file", bytes: fixture("pkcs8-ed25519.der") },
      { name: "enc.der", kind: "file", bytes: fixture("pkcs8-encrypted.der") },
      {
        name: "rsa.b64",
        kind: "file",
        bytes: text(Buffer.from(fixture("pkcs1-rsa.der")).toString("base64")),
      },
    ]);
    expect(engine.keyVaultSize()).toBe(3);
    const reachable = allBytes(structuredClone(snapshot)).join("|");
    for (const hex of secrets) {
      // Any 16-byte window of a secret would betray it.
      for (let offset = 0; offset + 32 <= hex.length; offset += 2) {
        expect(reachable).not.toContain(hex.slice(offset, offset + 32));
      }
    }
    for (const object of snapshot.objects) {
      if (object.kind === "private-key") {
        expect(object.der).toHaveLength(0);
      }
    }
  });

  test("PKCS#7 hands its certificates out as fragments of their own", async () => {
    const snapshot = await analyse([
      "chain.p7b",
      fixture("pkcs7-with-crl.der"),
    ]);
    expect(snapshot.inputs[0]?.container).toBe("pkcs7");
    const [container, entry] = snapshot.fragments;
    expect(container?.result).toEqual({ ok: true, children: [entry?.id] });
    expect(entry?.location).toEqual({
      kind: "pkcs7-entry",
      parent: container?.id,
      index: 0,
    });
    expect(codes(snapshot)).toEqual(["INPUT.PKCS7_EXTRA_CONTENT"]);
  });

  test("labels, unsupported types and unknown content are reported", async () => {
    const snapshot = await analyse(
      ["mislabelled.pem", text(pem("CERTIFICATE", fixture("pkcs7.der")))],
      ["crl.der", fixture("crl.der")],
      ["store.p12", fixture("pkcs12.der")],
      ["public.pem", text(pem("PUBLIC KEY", fixture("spki-ec.der")))],
      [
        "id_ed25519",
        text(
          "-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaA==\n-----END OPENSSH PRIVATE KEY-----\n",
        ),
      ],
      ["notes.txt", text("Just some notes about the rollout.\n")],
      ["photo.bin", new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])],
      ["cut.pem", text(pem("CERTIFICATE", certificate.subarray(0, 300)))],
    );
    const byCode = (code: string) =>
      snapshot.findings
        .filter((finding) => finding.code === code)
        .map((finding) => finding.params);
    expect(byCode("INPUT.LABEL_MISMATCH")).toEqual([
      { label: "CERTIFICATE", detected: "pkcs7" },
    ]);
    expect(byCode("INPUT.NOT_YET_SUPPORTED")).toEqual([
      { type: "crl" },
      { type: "pkcs12" },
      { type: "public-key" },
    ]);
    expect(byCode("INPUT.UNRECOGNIZED").map((params) => params.reason)).toEqual(
      ["openssh-key", "text-without-pki", "binary-unknown"],
    );
    expect(byCode("INPUT.UNREADABLE")).toEqual([
      {
        reason: "der-truncated",
        firstBytes: Buffer.from(certificate.subarray(0, 16)).toString("hex"),
        type: "certificate",
      },
    ]);
  });

  test("Kubernetes secrets: Base64 of PEM inside JSON", async () => {
    const secret = {
      kind: "Secret",
      data: {
        "tls.crt": Buffer.from(certPem).toString("base64"),
        note: "aGVsbG8=",
      },
    };
    const snapshot = await analyse([
      "secret.json",
      text(JSON.stringify(secret)),
    ]);
    expect(snapshot.inputs[0]?.container).toBe("json");
    expect(snapshot.fragments).toMatchObject([
      {
        encoding: "base64",
        detectedType: "certificate",
        location: { kind: "json", path: 'data["tls.crt"]' },
      },
    ]);
  });

  test("records repairs as a finding with their codes", async () => {
    const flat = `-----BEGIN CERTIFICATE----- ${Buffer.from(certificate).toString("base64")} -----END CERTIFICATE-----`;
    const snapshot = await analyse(["flat.pem", text(flat)]);
    expect(
      snapshot.findings.map((finding) => [finding.code, finding.params]),
    ).toEqual([["INPUT.REPAIRED", { repairs: "missing-line-breaks" }]]);
    expect(snapshot.fragments[0]?.repairs).toEqual([
      { kind: "missing-line-breaks" },
    ]);
  });

  test("enforces the size limits without reading the input", async () => {
    const engine = createEngine({
      crypto: globalThis.crypto,
      limits: {
        ...defaultEngineLimits,
        maxInputBytes: 100,
        maxInventoryBytes: 150,
      },
    });
    const snapshot = await engine.addInputs([
      { name: "big.pem", kind: "file", bytes: new Uint8Array(101) },
      { name: "a.pem", kind: "file", bytes: text("x".repeat(90)) },
      { name: "b.pem", kind: "file", bytes: text("y".repeat(90)) },
    ]);
    expect(
      snapshot.findings
        .filter((finding) => finding.code === "INPUT.LIMIT_EXCEEDED")
        .map((finding) => finding.params),
    ).toEqual([
      { limit: "input-size", value: 100 },
      { limit: "inventory-size", value: 150 },
    ]);
    expect(snapshot.inputs.map((input) => input.fragments.length)).toEqual([
      0, 1, 0,
    ]);
  });

  test("stops after the fragment limit", async () => {
    const engine = createEngine({
      crypto: globalThis.crypto,
      limits: {
        ...defaultEngineLimits,
        detection: { ...defaultEngineLimits.detection, maxFragments: 2 },
      },
    });
    const snapshot = await engine.addInputs([
      { name: "many.pem", kind: "file", bytes: text(`${certPem}\n`.repeat(4)) },
    ]);
    expect(
      snapshot.findings.find(
        (finding) => finding.code === "INPUT.LIMIT_EXCEEDED",
      )?.params,
    ).toEqual({ limit: "fragments", value: 2 });
  });
});
