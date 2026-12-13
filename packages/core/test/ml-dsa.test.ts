// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import {
  mlDsaLengths,
  readMlDsaPrivateKey,
  signMlDsa,
  verifyMlDsa,
} from "../src/crypto/mldsa.ts";
import { mlDsaParameters } from "../src/crypto/mldsaParameters.ts";
import { content, encodeDer, encodeOid, readNode } from "../src/detect/der.ts";
import { createEngine } from "../src/engine.ts";
import type { CertificateObject } from "../src/index.ts";
import { parseSpki } from "../src/parse/algorithm.ts";
import { corpusRoot } from "./corpus.ts";

const SETS = [
  ["ML-DSA-44", "2.16.840.1.101.3.4.3.17", 2, 1312, 2420],
  ["ML-DSA-65", "2.16.840.1.101.3.4.3.18", 3, 1952, 3309],
  ["ML-DSA-87", "2.16.840.1.101.3.4.3.19", 5, 2592, 4627],
] as const;

const corpusFile = (path: string): string =>
  readFileSync(join(corpusRoot, path), "utf8");

/** DER of the first PEM block of a corpus file. */
function pemDer(path: string): Uint8Array {
  const base64 = corpusFile(path)
    .replace(/-----[^-]+-----/gu, "")
    .replace(/\s+/gu, "");
  return new Uint8Array(Buffer.from(base64, "base64"));
}

/** The privateKey OCTET STRING content of a PKCS#8 key. */
function privateKeyOf(der: Uint8Array): Uint8Array {
  const node = readNode(der).children[2];
  if (node === undefined) {
    throw new Error("no privateKey");
  }
  return content(der, node);
}

async function chainOf(set: string) {
  const engine = createEngine({ crypto: globalThis.crypto });
  const snapshot = await engine.addInputs(
    ["chain.pem", "key-both.pem"].map((file) => ({
      name: file,
      kind: "file" as const,
      bytes: new TextEncoder().encode(
        corpusFile(`algorithms/${set.toLowerCase()}/${file}`),
      ),
    })),
  );
  return { engine, snapshot };
}

describe("ML-DSA parameter sets (S-10-6)", () => {
  test.each(SETS)("%s", (name, oid, category, publicKey, signature) => {
    expect(mlDsaParameters(oid)).toEqual({
      name,
      category,
      publicKey,
      signature,
    });
    // The plain table of the interface agrees with the library.
    expect(mlDsaLengths(oid)).toMatchObject({ publicKey, signature });
  });

  test.each([
    ["RSA with SHA3-256", "2.16.840.1.101.3.4.3.14"],
    ["SLH-DSA-SHA2-128s", "2.16.840.1.101.3.4.3.20"],
    ["Ed25519", "1.3.101.112"],
  ])("%s is no ML-DSA", (_name, oid) => {
    expect(mlDsaParameters(oid)).toBeUndefined();
  });
});

describe("ML-DSA private keys (S-10-3)", () => {
  test.each(SETS)(
    "%s: seed, expanded key and both give the same public key",
    (name, oid) => {
      const directory = `algorithms/${name.toLowerCase()}`;
      const keys = ["key-seed.pem", "key-expanded.pem", "key-both.pem"].map(
        (file) =>
          readMlDsaPrivateKey(
            oid,
            privateKeyOf(pemDer(`${directory}/${file}`)),
          ),
      );
      expect(keys.map((key) => (key.ok ? key.form : key.reason))).toEqual([
        "seed",
        "expanded",
        "both",
      ]);
      const publicKeys = keys.map((key) =>
        key.ok ? Buffer.from(key.publicKey).toString("hex") : "",
      );
      expect(new Set(publicKeys).size).toBe(1);
    },
  );

  test("a key whose seed and expanded key disagree is inconsistent", () => {
    const der = pemDer("broken/ml-dsa-key-inconsistent/key.pem");
    expect(
      readMlDsaPrivateKey("2.16.840.1.101.3.4.3.17", privateKeyOf(der)),
    ).toEqual({ ok: false, reason: "inconsistent" });
  });

  const seed = new Uint8Array(32).fill(7);
  test.each([
    ["a seed of 31 bytes", encodeDer(0x80, seed.subarray(1))],
    ["an expanded key of the wrong length", encodeDer(0x04, seed)],
    ["trailing bytes", Uint8Array.of(...encodeDer(0x80, seed), 0)],
    ["another tag", encodeDer(0x02, seed)],
    [
      "both with a third element",
      encodeDer(
        0x30,
        encodeDer(0x04, seed),
        encodeDer(0x04, seed),
        encodeDer(0x04, seed),
      ),
    ],
    ["the wrong OID", encodeDer(0x80, seed), "1.3.101.112"],
  ])("%s is malformed", (_name, privateKey, oid = SETS[0][1]) => {
    expect(readMlDsaPrivateKey(oid, privateKey)).toEqual({
      ok: false,
      reason: "malformed",
    });
  });
});

describe("ML-DSA signatures (S-10-2)", () => {
  test.each(SETS)(
    "%s: the core verifies what node:crypto signed, and nothing broken",
    async (name, oid) => {
      const { snapshot } = await chainOf(name);
      const [leaf, intermediate] = snapshot.objects.filter(
        (object): object is CertificateObject =>
          object.kind === "certificate" && !("parseError" in object),
      );
      if (leaf === undefined || intermediate === undefined) {
        throw new Error("chain incomplete");
      }
      const slice = (range: { start: number; end: number }) =>
        leaf.der.subarray(range.start, range.end);
      const tbs = slice(leaf.signed.tbs);
      const signature = slice(leaf.signed.signature);
      const spki = intermediate.der.subarray(
        intermediate.signed.spki.start,
        intermediate.signed.spki.end,
      );
      const bits = readNode(spki).children[1];
      if (bits === undefined) {
        throw new Error("SPKI without key bits");
      }
      const publicKey = content(spki, bits).subarray(1);

      expect(verifyMlDsa(oid, publicKey, signature, tbs)).toBe(true);
      const flipped = signature.slice();
      flipped[10] = (flipped[10] ?? 0) ^ 1;
      expect(verifyMlDsa(oid, publicKey, flipped, tbs)).toBe(false);
      expect(verifyMlDsa(oid, publicKey, signature.subarray(1), tbs)).toBe(
        false,
      );
      expect(verifyMlDsa(oid, publicKey.subarray(1), signature, tbs)).toBe(
        false,
      );
      expect(verifyMlDsa("1.3.101.112", publicKey, signature, tbs)).toBe(false);
    },
  );

  test("signing is hedged: two signatures differ, both verify", () => {
    const key = readMlDsaPrivateKey(
      SETS[1][1],
      privateKeyOf(pemDer("algorithms/ml-dsa-65/key-both.pem")),
    );
    if (!key.ok) {
      throw new Error("key unreadable");
    }
    const vaultKey = {
      kind: "ml-dsa" as const,
      oid: SETS[1][1],
      secretKey: key.secretKey,
    };
    const message = new TextEncoder().encode("request info");
    const first = signMlDsa(vaultKey, message);
    const second = signMlDsa(vaultKey, message);
    expect(Buffer.from(first).equals(Buffer.from(second))).toBe(false);
    for (const signature of [first, second]) {
      expect(verifyMlDsa(SETS[1][1], key.publicKey, signature, message)).toBe(
        true,
      );
    }
  });

  test.each([
    ["a public key of the wrong length", 1311, false],
    ["parameters in the AlgorithmIdentifier", 1312, true],
  ])("an ML-DSA SPKI with %s is no valid key", (_name, length, withParams) => {
    const oid = encodeOid(SETS[0][1]);
    const algorithm = withParams
      ? encodeDer(0x30, oid, Uint8Array.of(0x05, 0x00))
      : encodeDer(0x30, oid);
    const spki = encodeDer(
      0x30,
      algorithm,
      encodeDer(0x03, Uint8Array.of(0), new Uint8Array(length)),
    );
    expect(() => parseSpki(spki, readNode(spki))).toThrow();
  });
});

describe("Extract CSR with ML-DSA (S-10-4)", () => {
  test.each(SETS)(
    "%s: the leaf key signs the CSR in the core",
    async (name) => {
      const { engine, snapshot } = await chainOf(name);
      const leaf = snapshot.objects.find(
        (object): object is CertificateObject =>
          object.kind === "certificate" &&
          !("parseError" in object) &&
          object.summary.isCA === false,
      );
      const result = await engine.extractCsr(leaf?.id ?? ("" as never));
      expect(result.kind).toBe("csr");
      if (result.kind !== "csr") {
        return;
      }
      const check = createEngine({ crypto: globalThis.crypto });
      const both = await check.addInputs([
        {
          name: "leaf.der",
          kind: "file",
          bytes: leaf?.der ?? new Uint8Array(),
        },
        {
          name: "request.csr",
          kind: "paste",
          bytes: new TextEncoder().encode(result.pem),
        },
      ]);
      expect(
        both.findings.filter(
          (finding) =>
            finding.code.startsWith("SIG.") ||
            finding.code.startsWith("MATCH."),
        ),
      ).toEqual([]);
      expect(both.comparisons[0]).toMatchObject({ sameKey: true });
    },
  );
});
