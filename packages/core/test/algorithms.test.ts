// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "vitest";
import {
  algorithmFindings,
  CHROME_P256_CA_DISTRUST,
  NIST_DEPRECATED_FROM,
  NIST_DISALLOWED_FROM,
  WINDOWS_P256_ROOT_REMOVAL,
} from "../src/analysis/algorithms.ts";
import type { ObjectId } from "../src/model/ids.ts";
import type {
  AlgorithmInfo,
  InventoryObject,
  KeyAlgorithm,
  PublicKeyInfo,
} from "../src/model/objects.ts";

/**
 * The rules read only a few fields; the objects here carry just those. Real
 * certificates of every kind run through the corpus (algorithms/*).
 */
interface KeySpec {
  readonly algorithm: KeyAlgorithm;
  readonly curve?: string;
  readonly bits?: number;
  readonly spki?: string;
}

function publicKey(spec: KeySpec): PublicKeyInfo {
  return {
    algorithm: spec.algorithm,
    oid: "",
    ...(spec.curve === undefined ? {} : { ec: { curve: spec.curve } }),
    ...(spec.bits === undefined
      ? {}
      : { rsa: { bits: spec.bits, exponent: "010001" } }),
    spkiSha256: spec.spki ?? `${spec.algorithm}-${spec.curve ?? ""}`,
    keyIdSha1: "",
  };
}

const sha256: AlgorithmInfo = { oid: "1.2.840.10045.4.3.2", hash: "SHA-256" };

function certificate(
  id: string,
  key: KeySpec,
  options: {
    readonly ca?: boolean;
    readonly selfIssued?: boolean;
    readonly notAfter?: string;
    readonly signature?: AlgorithmInfo;
  } = {},
): InventoryObject {
  return {
    id: id as ObjectId,
    kind: "certificate",
    publicKey: publicKey(key),
    signatureAlgorithm: options.signature ?? sha256,
    validity: {
      notBefore: "2026-01-01T00:00:00Z",
      notAfter: options.notAfter ?? "2028-01-01T00:00:00Z",
    },
    summary: {
      isCA: options.ca ?? false,
      selfIssued: options.selfIssued ?? false,
    },
  } as unknown as InventoryObject;
}

function csr(
  id: string,
  key: KeySpec,
  options: { readonly ca?: boolean; readonly signature?: AlgorithmInfo } = {},
): InventoryObject {
  return {
    id: id as ObjectId,
    kind: "csr",
    publicKey: publicKey(key),
    signatureAlgorithm: options.signature ?? sha256,
    summary: { isCA: options.ca ?? null },
  } as unknown as InventoryObject;
}

function privateKey(id: string, key: KeySpec | null, params: KeySpec): object {
  return {
    id,
    kind: "private-key",
    algorithm: params.algorithm,
    params: {
      ...(params.curve === undefined ? {} : { curve: params.curve }),
      ...(params.bits === undefined ? {} : { bits: params.bits }),
    },
    publicKey: key === null ? null : publicKey(key),
  };
}

const p256: KeySpec = { algorithm: "ec", curve: "P-256" };
const p384: KeySpec = { algorithm: "ec", curve: "P-384" };
const before = (iso: string): string =>
  new Date(Date.parse(iso) - 1000).toISOString();

function run(
  objects: readonly unknown[],
  time = "2027-01-01T00:00:00Z",
  precautionary = false,
) {
  return algorithmFindings({
    objects: objects as InventoryObject[],
    time,
    precautionary,
  }).map((finding) => ({
    code: finding.code,
    refs: finding.refs.map((ref) => (ref.kind === "object" ? ref.id : "")),
    params: finding.params,
  }));
}

describe("P-256 at CAs (S-09-2)", () => {
  test.each([
    ["root", certificate("r", p256, { ca: true, selfIssued: true }), "root"],
    ["intermediate", certificate("i", p256, { ca: true }), "intermediate"],
    ["CSR for a CA", csr("c", p256, { ca: true }), "csr"],
  ])("%s with a P-256 key", (_name, object, role) => {
    expect(run([object])).toEqual([
      {
        code: "ALG.CA_KEY_P256_DISTRUST",
        refs: [object.id],
        params: {
          role,
          chrome: "upcoming",
          microsoft: "upcoming",
          asOf: "2026-12-13",
        },
      },
    ]);
  });

  test.each([
    ["a leaf", certificate("l", p256)],
    ["a CA on P-384", certificate("i", p384, { ca: true })],
    ["a CSR without CA:TRUE", csr("c", p256, { ca: false })],
    ["a CSR without Basic Constraints", csr("c", p256)],
    [
      "an RSA CA",
      certificate("i", { algorithm: "rsa", bits: 2048 }, { ca: true }),
    ],
  ])("not for %s", (_name, object) => {
    expect(run([object])).toEqual([]);
  });

  test.each([
    [before(WINDOWS_P256_ROOT_REMOVAL), "upcoming", "upcoming"],
    [WINDOWS_P256_ROOT_REMOVAL, "upcoming", "in-effect"],
    [before(CHROME_P256_CA_DISTRUST), "upcoming", "in-effect"],
    [CHROME_P256_CA_DISTRUST, "in-effect", "in-effect"],
  ])("checked at %s: Chrome %s, Microsoft %s", (time, chrome, microsoft) => {
    const [finding] = run([certificate("i", p256, { ca: true })], time);
    expect(finding?.params).toMatchObject({ chrome, microsoft });
  });
});

describe("weak keys and signatures (S-09-4)", () => {
  test.each([
    [1024, true],
    [2047, true],
    [2048, false],
  ])("RSA with %i bits", (bits, reported) => {
    const key: KeySpec = { algorithm: "rsa", bits };
    expect(run([certificate("l", key)]).map((f) => f.code)).toEqual(
      reported ? ["ALG.RSA_KEY_TOO_SMALL"] : [],
    );
  });

  test("an RSA private key without public half is checked by its size", () => {
    const key = privateKey("k", null, { algorithm: "rsa", bits: 1024 });
    expect(run([key])).toEqual([
      { code: "ALG.RSA_KEY_TOO_SMALL", refs: ["k"], params: { bits: 1024 } },
    ]);
  });

  test.each([
    [
      "SHA-1",
      {
        oid: "1.2.840.113549.1.1.5",
        name: "sha1WithRSAEncryption",
        hash: "SHA-1",
      },
    ],
    ["MD5", { oid: "1.2.840.113549.1.1.4", hash: "MD5" }],
    [
      "RSASSA-PSS with SHA-1",
      {
        oid: "1.2.840.113549.1.1.10",
        pss: { hash: "SHA-1", mgfHash: "SHA-1", saltLength: 20 },
      },
    ],
  ])(
    "%s signatures are reported at certificates and CSRs",
    (_name, signature) => {
      const rsa: KeySpec = { algorithm: "rsa", bits: 2048 };
      expect(
        run([
          certificate("i", rsa, { ca: true, signature }),
          csr("c", rsa, { signature }),
        ]).map((finding) => [finding.code, finding.refs[0]]),
      ).toEqual([
        ["ALG.SIGNATURE_SHA1", "i"],
        ["ALG.SIGNATURE_SHA1", "c"],
      ]);
    },
  );

  test("a self-signed root with SHA-1 is exempt, a self-issued leaf is not", () => {
    const signature = { oid: "1.2.840.113549.1.1.5", hash: "SHA-1" };
    const rsa: KeySpec = { algorithm: "rsa", bits: 2048 };
    expect(
      run([
        certificate("root", rsa, { ca: true, selfIssued: true, signature }),
        certificate("leaf", rsa, { selfIssued: true, signature }),
      ]).map((finding) => finding.refs[0]),
    ).toEqual(["leaf"]);
  });
});

describe("precautionary checks (S-09-3)", () => {
  test("are off by default", () => {
    expect(
      run([
        certificate("l", p256, { notAfter: "2040-01-01T00:00:00Z" }),
        certificate("e", { algorithm: "ed25519" }),
      ]),
    ).toEqual([]);
  });

  test.each([
    ["P-256", p256, "P-256"],
    [
      "brainpoolP256r1",
      { algorithm: "ec", curve: "brainpoolP256r1" },
      "brainpoolP256r1",
    ],
    ["Ed25519", { algorithm: "ed25519" }, "Ed25519"],
    ["Ed448", { algorithm: "ed448" }, "Ed448"],
    ["P-384", p384, null],
    ["P-521", { algorithm: "ec", curve: "P-521" }, null],
    ["RSA", { algorithm: "rsa", bits: 3072 }, null],
    ["ML-DSA", { algorithm: "ml-dsa" }, null],
  ] as const)("a key on %s", (_name, key, curve) => {
    const findings = run([certificate("l", key)], undefined, true).filter(
      (finding) => finding.code === "ALG.KEY_UNDER_SUSPICION",
    );
    expect(findings.map((finding) => finding.params.curve ?? null)).toEqual(
      curve === null ? [] : [curve],
    );
  });

  test("one finding per key, certificates first (S-09-9)", () => {
    const shared: KeySpec = { ...p256, spki: "shared" };
    const findings = run(
      [
        privateKey("key", shared, p256),
        csr("csr", shared),
        certificate("leaf", shared),
        certificate("other", { ...p256, spki: "other" }),
        privateKey("encrypted", null, p256),
      ],
      undefined,
      true,
    ).filter((finding) => finding.code === "ALG.KEY_UNDER_SUSPICION");
    expect(findings.map((finding) => finding.refs)).toEqual([
      ["leaf", "csr", "key"],
      ["other"],
      ["encrypted"],
    ]);
  });

  test.each([
    [before(NIST_DEPRECATED_FROM), null],
    [NIST_DEPRECATED_FROM, 2030],
    [before(NIST_DISALLOWED_FROM), 2030],
    [NIST_DISALLOWED_FROM, 2035],
  ])("valid until %s: deadline %s", (notAfter, deadline) => {
    const findings = run(
      [certificate("l", { algorithm: "rsa", bits: 3072 }, { notAfter })],
      undefined,
      true,
    ).filter((finding) => finding.code === "ALG.QUANTUM_DEADLINE");
    expect(findings.map((finding) => finding.params.deadline)).toEqual(
      deadline === null ? [] : [deadline],
    );
  });

  test("ML-DSA certificates have no quantum deadline", () => {
    expect(
      run(
        [
          certificate(
            "l",
            { algorithm: "ml-dsa" },
            { notAfter: "2040-01-01T00:00:00Z" },
          ),
        ],
        undefined,
        true,
      ),
    ).toEqual([]);
  });
});

test("unreadable objects are skipped", () => {
  const unreadable = {
    id: "u",
    kind: "certificate",
    parseError: { reason: "structure-invalid", detail: "" },
  };
  expect(run([unreadable], undefined, true)).toEqual([]);
});

test("the engine turns the precautionary checks on and off (S-09-7)", async () => {
  const { createEngine } = await import("../src/engine.ts");
  const { loadCases, readCaseInput } = await import("./corpus.ts");
  const testCase = loadCases().find(
    (entry) => entry.name === "algorithms/ec-p256",
  );
  if (testCase === undefined) {
    throw new Error("corpus case algorithms/ec-p256 is missing");
  }
  const engine = createEngine({ crypto: globalThis.crypto });
  await engine.setValidationTime(testCase.definition.validationTime);
  const off = await engine.addInputs(
    testCase.definition.inputs.map((file) => ({
      name: file,
      kind: "file" as const,
      bytes: readCaseInput(testCase, file),
    })),
  );
  const suspected = (snapshot: typeof off) =>
    snapshot.findings.filter((f) => f.code === "ALG.KEY_UNDER_SUSPICION")
      .length;
  expect(off.precautionary).toBe(false);
  expect(suspected(off)).toBe(0);

  const on = await engine.setPrecautionary(true);
  expect(on.precautionary).toBe(true);
  // Root, intermediate and the leaf key (certificate, CSR and private key).
  expect(suspected(on)).toBe(3);

  expect(suspected(await engine.setPrecautionary(false))).toBe(0);
});
