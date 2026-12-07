// SPDX-License-Identifier: Apache-2.0
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { encodeDer, encodeOid } from "../src/detect/der.ts";
import type { CertificateObject, ExtensionInfo } from "../src/model/objects.ts";
import type { Digest } from "../src/parse/algorithm.ts";
import { parseCertificate, parseCsr } from "../src/parse/certificate.ts";

const fixture = (name: string): Uint8Array =>
  new Uint8Array(readFileSync(join(import.meta.dirname, "fixtures/der", name)));

const digest: Digest = (algorithm, bytes) =>
  Promise.resolve(
    createHash(algorithm === "SHA-1" ? "sha1" : "sha256")
      .update(bytes)
      .digest("hex"),
  );

/* ------------------------------------------------------- a DER toolkit */

const bytesOf = (text: string): Uint8Array =>
  Uint8Array.from(text, (char) => char.charCodeAt(0));
const seq = (...parts: Uint8Array[]) => encodeDer(0x30, ...parts);
const set = (...parts: Uint8Array[]) => encodeDer(0x31, ...parts);
const ctx = (tag: number, ...parts: Uint8Array[]) =>
  encodeDer(0xa0 | tag, ...parts);
const prim = (tag: number, data: Uint8Array) => encodeDer(0x80 | tag, data);
const int = (...bytes: number[]) => encodeDer(0x02, Uint8Array.from(bytes));
const bool = (value: boolean) =>
  encodeDer(0x01, Uint8Array.of(value ? 0xff : 0));
const oid = encodeOid;
const utf8 = (text: string) => encodeDer(0x0c, new TextEncoder().encode(text));
const printable = (text: string) => encodeDer(0x13, bytesOf(text));
const ia5 = (text: string) => encodeDer(0x16, bytesOf(text));
const utc = (text: string) => encodeDer(0x17, bytesOf(text));
const generalized = (text: string) => encodeDer(0x18, bytesOf(text));
const bits = (data: Uint8Array | number[], unused = 0) =>
  encodeDer(0x03, Uint8Array.of(unused, ...data));
const octet = (data: Uint8Array) => encodeDer(0x04, data);
const nul = () => Uint8Array.of(0x05, 0x00);
const name = (...rdns: (readonly [string, Uint8Array])[]) =>
  seq(...rdns.map(([type, value]) => set(seq(oid(type), value))));
const extension = (type: string, value: Uint8Array, critical = false) =>
  seq(oid(type), ...(critical ? [bool(true)] : []), octet(value));

const CN = "2.5.4.3";
const O = "2.5.4.10";
const ecdsaSha256 = seq(oid("1.2.840.10045.4.3.2"));
const spkiEc = fixture("spki-ec.der");

interface CertOptions {
  readonly version?: Uint8Array | null;
  readonly serial?: Uint8Array;
  readonly issuer?: Uint8Array;
  readonly subject?: Uint8Array;
  readonly validity?: Uint8Array | null;
  readonly spki?: Uint8Array;
  readonly algorithm?: Uint8Array;
  readonly outerAlgorithm?: Uint8Array;
  readonly extensions?: readonly Uint8Array[];
}

function certificate(options: CertOptions = {}): Uint8Array {
  const issuer = options.issuer ?? name([CN, utf8("Test CA")]);
  const algorithm = options.algorithm ?? ecdsaSha256;
  const tbs = seq(
    ...(options.version === null ? [] : [options.version ?? ctx(0, int(2))]),
    options.serial ?? int(0x10, 0x01),
    algorithm,
    issuer,
    ...(options.validity === null
      ? []
      : [
          options.validity ??
            seq(utc("260101000000Z"), generalized("20460101000000Z")),
        ]),
    options.subject ?? name([CN, utf8("leaf.example.test")]),
    options.spki ?? spkiEc,
    ...(options.extensions === undefined
      ? []
      : [ctx(3, seq(...options.extensions))]),
  );
  return seq(tbs, options.outerAlgorithm ?? algorithm, bits([0x30, 0x00]));
}

/** The same value with another length form for its outermost node. */
function reencodeOuter(
  der: Uint8Array,
  form: "non-minimal" | "indefinite",
): Uint8Array {
  const lengthByte = der[1] ?? 0;
  const header = lengthByte < 0x80 ? 2 : 2 + (lengthByte & 0x7f);
  const inner = der.subarray(header);
  return form === "indefinite"
    ? Uint8Array.of(0x30, 0x80, ...inner, 0, 0)
    : Uint8Array.of(
        0x30,
        0x83,
        inner.length >> 16,
        (inner.length >> 8) & 0xff,
        inner.length & 0xff,
        ...inner,
      );
}

async function parsed(
  der: Uint8Array,
): Promise<Omit<CertificateObject, "id" | "occurrences">> {
  const result = await parseCertificate(der, digest);
  if (!result.ok) {
    throw new Error(`${result.reason}: ${result.detail}`);
  }
  return result.object;
}

function parsedExtension(
  object: { readonly extensions: readonly ExtensionInfo[] },
  type: string,
): ExtensionInfo["parsed"] {
  return object.extensions.find((entry) => entry.oid === type)?.parsed ?? null;
}

/* --------------------------------------------------------------- tests */

describe("certificates made by OpenSSL", () => {
  test("reads the self-signed fixture", async () => {
    const der = fixture("certificate.der");
    const object = await parsed(der);
    expect(object.version).toBe(3);
    expect(object.serial).toEqual({ hex: "1001", decimal: "4097" });
    expect(object.subject.display).toBe(
      "O=PKI Inspector Tests,CN=Fixture Test",
    );
    expect(object.subject.rdns.flat().map((value) => value.stringType)).toEqual(
      ["UTF8String", "UTF8String"],
    );
    expect(object.signatureAlgorithm).toMatchObject({
      name: "ecdsa-with-SHA256",
      hash: "SHA-256",
    });
    expect(object.publicKey).toMatchObject({
      algorithm: "ec",
      ec: { curve: "P-256" },
    });
    expect(object.publicKey.spkiSha256).toBe(
      createHash("sha256").update(spkiEc).digest("hex"),
    );
    expect(object.fingerprints.sha256).toBe(
      createHash("sha256").update(der).digest("hex"),
    );
    expect(object.summary.selfIssued).toBe(true);
    expect(object.summary.isCA).toBe(true);
    // OpenSSL derives the SKI with RFC 5280 method 1, as keyIdSha1 does.
    expect(object.summary.ski).toBe(object.publicKey.keyIdSha1);
    expect(object.parseIssues).toEqual([]);
  });

  test("reads the CSR fixture", async () => {
    const result = await parseCsr(fixture("csr.der"), digest);
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.object).toMatchObject({
      version: 1,
      subject: { display: "O=PKI Inspector Tests,CN=Fixture Test" },
      signatureAlgorithm: { name: "ecdsa-with-SHA256" },
      requestedExtensions: [],
      attributes: [],
    });
    expect(result.object.publicKey.spkiSha256).toBe(
      createHash("sha256").update(spkiEc).digest("hex"),
    );
  });
});

describe("extensions", () => {
  const SAN = "2.5.29.17";

  test("every extension of RFC 5280 is typed", async () => {
    const ipv6 = Uint8Array.of(
      0x20,
      0x01,
      0x0d,
      0xb8,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      1,
    );
    const sct = Uint8Array.of(
      0,
      49, // list length
      0,
      47, // SCT length
      0, // version v1
      ...new Array<number>(32).fill(0xab), // log id
      0,
      0,
      1,
      0x8f,
      0x5f,
      0x5c,
      0x1e,
      0x00, // timestamp in ms
      0,
      0, // extensions
      4,
      3,
      0,
      0, // hash, signature algorithm, empty signature
    );
    const object = await parsed(
      certificate({
        extensions: [
          extension("2.5.29.19", seq(bool(true), int(0)), true),
          extension("2.5.29.15", bits([0x86], 1), true),
          extension(
            "2.5.29.37",
            seq(oid("1.3.6.1.5.5.7.3.1"), oid("1.3.6.1.5.5.7.3.2")),
          ),
          extension(
            SAN,
            seq(
              prim(2, bytesOf("leaf.example.test")),
              prim(7, Uint8Array.of(192, 0, 2, 1)),
              prim(7, ipv6),
              prim(1, bytesOf("ops@example.test")),
              prim(6, bytesOf("https://example.test/")),
              ctx(4, name([CN, utf8("Dir, Name")])),
              ctx(
                0,
                oid("1.3.6.1.4.1.311.20.2.3"),
                ctx(0, utf8("user@example.test")),
              ),
              prim(8, oid("1.2.3.4").subarray(2)),
            ),
          ),
          extension("2.5.29.18", seq(prim(1, bytesOf("ca@example.test")))),
          extension("2.5.29.14", octet(Uint8Array.of(1, 2, 3))),
          extension(
            "2.5.29.35",
            seq(
              prim(0, Uint8Array.of(4, 5)),
              ctx(1, ctx(4, name([CN, utf8("Root")]))),
              prim(2, Uint8Array.of(0x0a)),
            ),
          ),
          extension(
            "2.5.29.32",
            seq(
              seq(
                oid("2.23.140.1.2.1"),
                seq(
                  seq(
                    oid("1.3.6.1.5.5.7.2.1"),
                    ia5("https://example.test/cps"),
                  ),
                  seq(oid("1.3.6.1.5.5.7.2.2"), seq(utf8("Notice text"))),
                ),
              ),
            ),
          ),
          extension("2.5.29.33", seq(seq(oid("1.2.3"), oid("1.2.4")))),
          extension(
            "2.5.29.36",
            seq(prim(0, Uint8Array.of(0)), prim(1, Uint8Array.of(2))),
          ),
          extension("2.5.29.54", int(1)),
          extension(
            "2.5.29.30",
            seq(
              ctx(0, seq(prim(2, bytesOf(".example.test")))),
              ctx(1, seq(prim(7, Uint8Array.of(10, 0, 0, 0, 255, 0, 0, 0)))),
            ),
            true,
          ),
          extension(
            "2.5.29.31",
            seq(
              seq(
                ctx(
                  0,
                  ctx(0, prim(6, bytesOf("http://crl.example.test/a.crl"))),
                ),
              ),
              seq(
                ctx(0, ctx(1, seq(oid(CN), utf8("part")))),
                prim(1, Uint8Array.of(6, 0x40)),
              ),
            ),
          ),
          extension(
            "2.5.29.46",
            seq(
              seq(
                ctx(
                  0,
                  ctx(0, prim(6, bytesOf("http://crl.example.test/delta.crl"))),
                ),
              ),
            ),
          ),
          extension(
            "1.3.6.1.5.5.7.1.1",
            seq(
              seq(
                oid("1.3.6.1.5.5.7.48.1"),
                prim(6, bytesOf("http://ocsp.example.test")),
              ),
              seq(
                oid("1.3.6.1.5.5.7.48.2"),
                prim(6, bytesOf("http://ca.example.test/ca.crt")),
              ),
            ),
          ),
          extension(
            "1.3.6.1.5.5.7.1.11",
            seq(
              seq(
                oid("1.3.6.1.5.5.7.48.5"),
                prim(6, bytesOf("http://repo.example.test")),
              ),
            ),
          ),
          extension(
            "2.5.29.9",
            seq(
              seq(
                oid("1.3.6.1.5.5.7.9.1"),
                set(generalized("19700101000000Z")),
              ),
            ),
          ),
          extension("1.3.6.1.4.1.11129.2.4.2", octet(sct)),
          extension("1.3.6.1.4.1.11129.2.4.3", nul(), true),
          extension("1.2.3.4.5", Uint8Array.of(0xff, 0xff)),
        ],
      }),
    );
    expect(object.parseIssues).toEqual([]);
    expect(parsedExtension(object, "2.5.29.19")).toEqual({
      kind: "basicConstraints",
      ca: true,
      pathLen: 0,
    });
    expect(parsedExtension(object, "2.5.29.15")).toEqual({
      kind: "keyUsage",
      usages: ["digitalSignature", "keyCertSign", "cRLSign"],
    });
    expect(parsedExtension(object, SAN)).toEqual({
      kind: "subjectAltName",
      names: [
        { type: "dns", value: "leaf.example.test" },
        { type: "ip", value: "192.0.2.1" },
        { type: "ip", value: "2001:db8::1" },
        { type: "email", value: "ops@example.test" },
        { type: "uri", value: "https://example.test/" },
        { type: "directory", value: "CN=Dir\\, Name" },
        { type: "other-name", value: "User Principal Name: user@example.test" },
        { type: "registered-id", value: "1.2.3.4" },
      ],
    });
    expect(parsedExtension(object, "2.5.29.35")).toEqual({
      kind: "authorityKeyIdentifier",
      keyId: "0405",
      issuer: [{ type: "directory", value: "CN=Root" }],
      serial: "0A",
    });
    expect(parsedExtension(object, "2.5.29.32")).toEqual({
      kind: "certificatePolicies",
      policies: [
        {
          oid: "2.23.140.1.2.1",
          cps: ["https://example.test/cps"],
          notices: ["Notice text"],
        },
      ],
    });
    expect(parsedExtension(object, "2.5.29.33")).toEqual({
      kind: "policyMappings",
      mappings: [{ issuerDomain: "1.2.3", subjectDomain: "1.2.4" }],
    });
    expect(parsedExtension(object, "2.5.29.36")).toEqual({
      kind: "policyConstraints",
      requireExplicitPolicy: 0,
      inhibitPolicyMapping: 2,
    });
    expect(parsedExtension(object, "2.5.29.54")).toEqual({
      kind: "inhibitAnyPolicy",
      skipCerts: 1,
    });
    expect(parsedExtension(object, "2.5.29.30")).toEqual({
      kind: "nameConstraints",
      permitted: [{ type: "dns", value: ".example.test" }],
      excluded: [{ type: "ip", value: "10.0.0.0/8" }],
    });
    expect(parsedExtension(object, "2.5.29.31")).toEqual({
      kind: "crlDistributionPoints",
      points: [
        {
          fullName: [{ type: "uri", value: "http://crl.example.test/a.crl" }],
          crlIssuer: [],
        },
        {
          fullName: [],
          relativeName: "CN=part",
          reasons: ["keyCompromise"],
          crlIssuer: [],
        },
      ],
    });
    expect(parsedExtension(object, "2.5.29.46")).toMatchObject({
      kind: "freshestCrl",
    });
    expect(object.summary.aiaCaIssuers).toEqual([
      "http://ca.example.test/ca.crt",
    ]);
    expect(parsedExtension(object, "1.3.6.1.5.5.7.1.11")).toMatchObject({
      kind: "subjectInfoAccess",
    });
    expect(parsedExtension(object, "2.5.29.9")).toEqual({
      kind: "subjectDirectoryAttributes",
      attributes: ["1.3.6.1.5.5.7.9.1"],
    });
    expect(parsedExtension(object, "1.3.6.1.4.1.11129.2.4.2")).toEqual({
      kind: "sctList",
      timestamps: [
        {
          version: 0,
          logId: "ab".repeat(32),
          timestamp: new Date(0x018f5f5c1e00).toISOString(),
        },
      ],
    });
    expect(parsedExtension(object, "1.3.6.1.4.1.11129.2.4.3")).toEqual({
      kind: "precertPoison",
    });
    expect(
      object.extensions.find((entry) => entry.oid === "1.2.3.4.5"),
    ).toMatchObject({
      parsed: null,
      critical: false,
    });
    expect(object.summary).toMatchObject({
      isCA: true,
      pathLen: 0,
      keyUsage: ["digitalSignature", "keyCertSign", "cRLSign"],
      extKeyUsage: ["1.3.6.1.5.5.7.3.1", "1.3.6.1.5.5.7.3.2"],
      ski: "010203",
      aki: { keyId: "0405", serial: "0A" },
    });
  });

  test("a broken extension leaves the rest of the certificate readable", async () => {
    const object = await parsed(
      certificate({
        extensions: [
          extension(SAN, seq(int(1))),
          extension("2.5.29.15", Uint8Array.of(0x03, 0x05, 0x00)),
          extension("2.5.29.19", seq()),
        ],
      }),
    );
    expect(object.subject.display).toBe("CN=leaf.example.test");
    expect(object.parseIssues).toEqual([
      { kind: "extension-unreadable", oid: SAN, reason: "structure-invalid" },
      { kind: "extension-unreadable", oid: "2.5.29.15", reason: "der-invalid" },
    ]);
    expect(parsedExtension(object, "2.5.29.19")).toEqual({
      kind: "basicConstraints",
      ca: false,
      pathLen: null,
    });
  });
});

describe("fields", () => {
  test("serial numbers keep their sign and length", async () => {
    const negative = await parsed(certificate({ serial: int(0xff, 0x01) }));
    expect(negative.serial).toEqual({ hex: "FF", decimal: "-255" });
    const long = await parsed(
      certificate({ serial: int(...new Array<number>(21).fill(0x11)) }),
    );
    expect(long.serial.hex).toHaveLength(42);
  });

  test("UTCTime follows the year rule of RFC 5280, GeneralizedTime keeps fractions", async () => {
    const old = await parsed(
      certificate({
        validity: seq(utc("500101000000Z"), utc("491231235959Z")),
      }),
    );
    expect(old.validity).toEqual({
      notBefore: "1950-01-01T00:00:00Z",
      notAfter: "2049-12-31T23:59:59Z",
    });
    const fine = await parsed(
      certificate({
        validity: seq(
          generalized("20260101000000.5Z"),
          generalized("99991231235959Z"),
        ),
      }),
    );
    expect(fine.validity).toEqual({
      notBefore: "2026-01-01T00:00:00.500Z",
      notAfter: "9999-12-31T23:59:59Z",
    });
  });

  test("names keep every string type and escape for RFC 4514", async () => {
    const object = await parsed(
      certificate({
        subject: seq(
          set(seq(oid("2.5.4.6"), printable("DE"))),
          set(
            seq(
              oid(O),
              encodeDer(
                0x14,
                Uint8Array.of(0x4d, 0xfc, 0x6c, 0x6c, 0x65, 0x72),
              ),
            ),
          ),
          set(
            seq(
              oid("2.5.4.11"),
              encodeDer(0x1e, Uint8Array.of(0, 0x41, 0x20, 0xac)),
            ),
          ),
          set(
            seq(
              oid("2.5.4.11"),
              encodeDer(0x1c, Uint8Array.of(0, 1, 0xf6, 0x00)),
            ),
          ),
          set(
            seq(oid(CN), utf8("a,b")),
            seq(oid("0.9.2342.19200300.100.1.1"), utf8("u1")),
          ),
          set(seq(oid("1.2.3.4"), int(5))),
          set(seq(oid("2.5.4.12"), encodeDer(0x0c, Uint8Array.of(0xc3, 0x28)))),
        ),
      }),
    );
    expect(
      object.subject.rdns
        .flat()
        .map((value) => [value.value, value.stringType]),
    ).toEqual([
      ["DE", "PrintableString"],
      ["Müller", "TeletexString"],
      ["A€", "BMPString"],
      ["😀", "UniversalString"],
      ["a,b", "UTF8String"],
      ["u1", "UTF8String"],
      ["#020105", "other"],
      ["�(", "UTF8String"],
    ]);
    expect(object.subject.display).toBe(
      "title=�(,1.2.3.4=#020105,UID=u1+CN=a\\,b,OU=😀,OU=A€,O=Müller,C=DE",
    );
  });

  test("a version 1 certificate has no version field", async () => {
    expect((await parsed(certificate({ version: null }))).version).toBe(1);
  });

  test("RSASSA-PSS parameters are read from the algorithm and the key", async () => {
    const pssParams = seq(
      ctx(0, seq(oid("2.16.840.1.101.3.4.2.1"))),
      ctx(
        1,
        seq(oid("1.2.840.113549.1.1.8"), seq(oid("2.16.840.1.101.3.4.2.1"))),
      ),
      ctx(2, int(32)),
    );
    const algorithm = seq(oid("1.2.840.113549.1.1.10"), pssParams);
    const spki = seq(algorithm, bits(fixture("pkcs1-rsa-public.der")));
    const object = await parsed(certificate({ algorithm, spki }));
    expect(object.signatureAlgorithm).toMatchObject({
      name: "RSASSA-PSS",
      pss: { hash: "SHA-256", mgfHash: "SHA-256", saltLength: 32 },
    });
    expect(object.publicKey).toMatchObject({
      algorithm: "rsa",
      rsa: { bits: 2048, exponent: "65537" },
      pss: { hash: "SHA-256", saltLength: 32 },
    });
  });

  test("curves outside the MVP keep their name, unknown ones their OID", async () => {
    const point = bits([0x04, 1, 2]);
    const brainpool = await parsed(
      certificate({
        spki: seq(
          seq(oid("1.2.840.10045.2.1"), oid("1.3.36.3.3.2.8.1.1.7")),
          point,
        ),
      }),
    );
    expect(brainpool.publicKey.ec).toEqual({ curve: "brainpoolP256r1" });
    const unknown = await parsed(
      certificate({
        spki: seq(seq(oid("1.2.840.10045.2.1"), oid("1.2.3.99")), point),
      }),
    );
    expect(unknown.publicKey.ec).toEqual({ curve: "1.2.3.99" });
    const ed448 = await parsed(
      certificate({
        spki: seq(seq(oid("1.3.101.113")), bits(new Array<number>(57).fill(1))),
      }),
    );
    expect(ed448.publicKey.algorithm).toBe("ed448");
  });
});

describe("unreadable structures", () => {
  test.each([
    ["no validity", certificate({ validity: null }), "structure-invalid"],
    [
      "inner and outer algorithm differ",
      certificate({ outerAlgorithm: seq(oid("1.2.840.10045.4.3.3")) }),
      "structure-invalid",
    ],
    ["trailing bytes", Uint8Array.of(...certificate(), 0x00), "der-invalid"],
    [
      "a non-minimal length",
      reencodeOuter(certificate(), "non-minimal"),
      "der-invalid",
    ],
    [
      "an indefinite length",
      reencodeOuter(certificate(), "indefinite"),
      "der-invalid",
    ],
    [
      "a broken time",
      certificate({
        validity: seq(utc("261301000000Z"), utc("270101000000Z")),
      }),
      "structure-invalid",
    ],
    [
      "an unsupported curve parameter",
      certificate({
        spki: seq(seq(oid("1.2.840.10045.2.1"), nul()), bits([4])),
      }),
      "structure-invalid",
    ],
  ])("%s", async (_, der, reason) => {
    const result = await parseCertificate(der, digest);
    expect(result).toMatchObject({ ok: false, reason });
  });
});
