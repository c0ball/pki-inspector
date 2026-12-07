// SPDX-License-Identifier: Apache-2.0
/**
 * Generates the parser cases of sprint 3 (S-03-18, S-03-19):
 *
 *   corpus/algorithms/   every MVP algorithm as root → intermediate → leaf,
 *                        CSR and the leaf key in each format; foreign
 *                        algorithms; RSA-PSS keys with parameters
 *   corpus/broken/       unreadable extension and structure, validity
 *   corpus/formats/names-*  string types, control and bidi characters,
 *                        multi-valued RDNs, empty subject, long names
 *
 *   pnpm --filter @pki-inspector/corpus-gen parsing
 *
 * Leaf keys are the fixed test keys in corpus/keys; root and intermediate
 * keys are made per run and never written. Signatures are random for ECDSA
 * and DSA, so a run changes bytes; run `crosscheck` afterwards.
 */
import { generateKeyPairSync, type KeyObject } from "node:crypto";
import { children, readTlv } from "./der.ts";
import { type CaseSpec, objectId, pemFragments, writeCase } from "./cases.ts";
import {
  ATTR,
  EXT,
  KU,
  type Hash,
  bmp,
  certificate,
  csr,
  extension,
  ia5,
  integer,
  loadKey,
  name,
  oid,
  pem,
  printable,
  seq,
  set,
  signer,
  simpleName,
  spkiOf,
  t61,
  utc,
  utf8,
} from "./x509build.ts";

const generator = "tools/corpus-gen/src/parsing.ts";
const validationTime = "2027-06-01T00:00:00Z";

/* ------------------------------------------------------------ chains */

interface Algorithm {
  readonly case: string;
  readonly description: string;
  readonly keyFile: string;
  readonly hash: Hash;
  readonly pss?: boolean;
  /** Makes a fresh key of the same type for root and intermediate. */
  readonly fresh: () => KeyObject;
}

const rsa = (bits: number) => () =>
  generateKeyPairSync("rsa", { modulusLength: bits }).privateKey;
const ec = (curve: string) => () =>
  generateKeyPairSync("ec", { namedCurve: curve }).privateKey;

const algorithms: readonly Algorithm[] = [
  {
    case: "rsa-2048",
    description: "RSA 2048 with PKCS#1 v1.5 and SHA-256",
    keyFile: "rsa-2048",
    hash: "sha256",
    fresh: rsa(2048),
  },
  {
    case: "rsa-3072",
    description: "RSA 3072 with PKCS#1 v1.5 and SHA-384",
    keyFile: "rsa-3072",
    hash: "sha384",
    fresh: rsa(3072),
  },
  {
    case: "rsa-4096",
    description: "RSA 4096 with PKCS#1 v1.5 and SHA-512",
    keyFile: "rsa-4096",
    hash: "sha512",
    fresh: rsa(4096),
  },
  {
    case: "rsa-pss",
    description: "RSA 2048 with RSASSA-PSS, SHA-256 and MGF1-SHA-256",
    keyFile: "rsa-2048",
    hash: "sha256",
    pss: true,
    fresh: rsa(2048),
  },
  {
    case: "ec-p256",
    description: "ECDSA P-256 with SHA-256",
    keyFile: "ec-p256",
    hash: "sha256",
    fresh: ec("P-256"),
  },
  {
    case: "ec-p384",
    description: "ECDSA P-384 with SHA-384",
    keyFile: "ec-p384",
    hash: "sha384",
    fresh: ec("P-384"),
  },
  {
    case: "ec-p521",
    description: "ECDSA P-521 with SHA-512",
    keyFile: "ec-p521",
    hash: "sha512",
    fresh: ec("P-521"),
  },
  {
    case: "ed25519",
    description: "Ed25519",
    keyFile: "ed25519",
    hash: "sha256",
    fresh: () => generateKeyPairSync("ed25519").privateKey,
  },
];

interface Chain {
  readonly root: Uint8Array;
  readonly intermediate: Uint8Array;
  readonly leaf: Uint8Array;
}

function chain(
  algorithm: Algorithm,
  leafKey: KeyObject,
  label: string,
  leafExtensions: readonly Uint8Array[] = [],
): Chain {
  const rootKey = algorithm.fresh();
  const intermediateKey = algorithm.fresh();
  const options = {
    hash: algorithm.hash,
    ...(algorithm.pss === true ? { pss: true } : {}),
  };
  const rootName = simpleName(
    [ATTR.O, "PKI Inspector Tests"],
    [ATTR.CN, `Algorithms ${label} Root`],
  );
  const intermediateName = simpleName(
    [ATTR.O, "PKI Inspector Tests"],
    [ATTR.CN, `Algorithms ${label} Intermediate`],
  );
  const rootSpki = spkiOf(rootKey);
  const intermediateSpki = spkiOf(intermediateKey);
  const leafSpki = spkiOf(leafKey);
  const root = certificate({
    serial: "01",
    issuer: rootName,
    subject: rootName,
    notBefore: utc("260101000000Z"),
    notAfter: utc("410101000000Z"),
    spki: rootSpki,
    extensions: [
      EXT.basicConstraints(true),
      EXT.keyUsage([KU.keyCertSign, KU.cRLSign]),
      EXT.ski(rootSpki),
    ],
    signer: signer(rootKey, options),
  });
  const intermediate = certificate({
    serial: "02",
    issuer: rootName,
    subject: intermediateName,
    notBefore: utc("260101000000Z"),
    notAfter: utc("360101000000Z"),
    spki: intermediateSpki,
    extensions: [
      EXT.basicConstraints(true, 0),
      EXT.keyUsage([KU.keyCertSign, KU.cRLSign]),
      EXT.ski(intermediateSpki),
      EXT.aki(rootSpki),
    ],
    signer: signer(rootKey, options),
  });
  const host = `${label.toLowerCase()}.algorithms.example.test`;
  const leaf = certificate({
    serial: "03",
    issuer: intermediateName,
    subject: simpleName([ATTR.CN, host]),
    notBefore: utc("260601000000Z"),
    notAfter: utc("280601000000Z"),
    spki: leafSpki,
    extensions: [
      EXT.basicConstraints(false),
      EXT.keyUsage([KU.digitalSignature]),
      EXT.serverAuth(),
      EXT.ski(leafSpki),
      EXT.aki(intermediateSpki),
      EXT.sanDns(host),
      ...leafExtensions,
    ],
    signer: signer(intermediateKey, options),
  });
  return { root, intermediate, leaf };
}

/** SEC1 without the optional public key [1] (S-03-18). */
function bareSec1(key: KeyObject): Uint8Array {
  const der = new Uint8Array(key.export({ type: "sec1", format: "der" }));
  const root = readTlv(der, 0);
  const kept = children(der, root).filter((child) => der[child.start] !== 0xa1);
  return seq(...kept.map((child) => der.subarray(child.start, child.end)));
}

function algorithmCase(algorithm: Algorithm): CaseSpec {
  const key = loadKey(algorithm.keyFile);
  const { root, intermediate, leaf } = chain(
    algorithm,
    key,
    algorithm.case.toUpperCase(),
  );
  const host = `${algorithm.case}.algorithms.example.test`;
  const request = csr({
    subject: simpleName([ATTR.O, "PKI Inspector Tests"], [ATTR.CN, host]),
    spki: spkiOf(key),
    extensions: [EXT.sanDns(host), EXT.keyUsage([KU.digitalSignature])],
    attributes: [
      seq(oid("1.2.840.113549.1.9.7"), set(utf8("not a real password"))),
      seq(oid("1.2.840.113549.1.9.2"), set(utf8("algorithms test"))),
    ],
    signer: signer(key, {
      hash: algorithm.hash,
      ...(algorithm.pss === true ? { pss: true } : {}),
    }),
  });
  const keyFiles: Record<string, string> = {
    "key-pkcs8.pem": key.export({ type: "pkcs8", format: "pem" }),
  };
  if (key.asymmetricKeyType === "rsa") {
    keyFiles["key-pkcs1.pem"] = key.export({ type: "pkcs1", format: "pem" });
  }
  if (key.asymmetricKeyType === "ec") {
    keyFiles["key-sec1.pem"] = key.export({ type: "sec1", format: "pem" });
    keyFiles["key-sec1-without-public.pem"] = pem(
      "EC PRIVATE KEY",
      bareSec1(key),
    );
  }
  const files = {
    "chain.pem":
      pem("CERTIFICATE", leaf) +
      pem("CERTIFICATE", intermediate) +
      pem("CERTIFICATE", root),
    "leaf.csr": pem("CERTIFICATE REQUEST", request),
    ...keyFiles,
  };
  return {
    path: `algorithms/${algorithm.case}`,
    description: `${algorithm.description}: root, intermediate and leaf, a CSR, the leaf key in every format`,
    generator,
    validationTime,
    files,
    containers: Object.keys(files).map(() => "pem"),
    objects: { certificate: 3, csr: 1, privateKey: 1 },
    fragments: [
      ...pemFragments("chain.pem", "certificate", "certificate", "certificate"),
      ...pemFragments("leaf.csr", "csr"),
      ...Object.keys(keyFiles).flatMap((file) =>
        pemFragments(file, "private-key"),
      ),
    ],
    findings: Object.keys(keyFiles).map((file) => ({
      code: "INPUT.PRIVATE_KEY",
      ref: file,
    })),
  };
}

/** Certificates of algorithms the MVP reads but cannot verify (S-03-10). */
function foreignCase(): CaseSpec {
  const files: Record<string, string> = {};
  const unsupported: { code: string; ref: string }[] = [];
  const keys: readonly (readonly [string, string])[] = [
    ["ed448.pem", "ed448"],
    ["brainpoolp256r1.pem", "ec-brainpoolp256r1"],
    ["dsa-2048.pem", "dsa-2048"],
  ];
  for (const [file, keyFile] of keys) {
    const key = loadKey(keyFile);
    const subject = simpleName(
      [ATTR.O, "PKI Inspector Tests"],
      [ATTR.CN, `Foreign algorithm ${keyFile}`],
    );
    const der = certificate({
      serial: "10",
      issuer: subject,
      subject,
      notBefore: utc("260101000000Z"),
      notAfter: utc("360101000000Z"),
      spki: spkiOf(key),
      extensions: [EXT.basicConstraints(true), EXT.ski(spkiOf(key))],
      signer: signer(key),
    });
    files[file] = pem("CERTIFICATE", der);
    // WebCrypto cannot check these self-signatures (S-04-2).
    unsupported.push({ code: "SIG.UNSUPPORTED", ref: objectId(der) });
  }
  return {
    path: "algorithms/foreign",
    description:
      "Self-signed certificates with Ed448, brainpoolP256r1 and DSA: read, but not verifiable in the MVP",
    generator,
    validationTime,
    files,
    containers: Object.keys(files).map(() => "pem"),
    objects: { certificate: 3 },
    fragments: Object.keys(files).flatMap((file) =>
      pemFragments(file, "certificate"),
    ),
    findings: unsupported,
  };
}

/** A leaf whose own key is an id-RSASSA-PSS key with parameters. */
function pssKeyCase(): CaseSpec {
  const issuerKey = generateKeyPairSync("rsa", {
    modulusLength: 2048,
  }).privateKey;
  // Parameters in the SPKI: SHA-256 and MGF1-SHA-256 (salt length left to the default).
  const pssKey = generateKeyPairSync("rsa-pss", {
    modulusLength: 2048,
    hashAlgorithm: "sha256",
    mgf1HashAlgorithm: "sha256",
  }).privateKey;
  const issuer = simpleName(
    [ATTR.O, "PKI Inspector Tests"],
    [ATTR.CN, "Algorithms PSS Issuer"],
  );
  const leaf = certificate({
    serial: "20",
    issuer,
    subject: simpleName([ATTR.CN, "pss-key.algorithms.example.test"]),
    notBefore: utc("260601000000Z"),
    notAfter: utc("280601000000Z"),
    spki: spkiOf(pssKey),
    extensions: [
      EXT.basicConstraints(false),
      EXT.sanDns("pss-key.algorithms.example.test"),
    ],
    signer: signer(issuerKey, { pss: true }),
  });
  return {
    path: "algorithms/rsa-pss-key",
    description:
      "A leaf with an id-RSASSA-PSS public key restricted to SHA-256, signed with RSASSA-PSS",
    generator,
    validationTime,
    files: { "leaf.pem": pem("CERTIFICATE", leaf) },
    containers: ["pem"],
    objects: { certificate: 1 },
    fragments: pemFragments("leaf.pem", "certificate"),
  };
}

/* ------------------------------------------------------------ broken */

function selfSigned(
  subject: Uint8Array,
  notBefore: Uint8Array,
  notAfter: Uint8Array,
  extensions: readonly Uint8Array[],
): Uint8Array {
  const key = loadKey("ec-p256");
  return certificate({
    serial: "30",
    issuer: subject,
    subject,
    notBefore,
    notAfter,
    spki: spkiOf(key),
    extensions,
    signer: signer(key),
  });
}

function brokenCases(): CaseSpec[] {
  const out: CaseSpec[] = [];
  const unreadable = selfSigned(
    simpleName([ATTR.CN, "broken-san.example.test"]),
    utc("260101000000Z"),
    utc("360101000000Z"),
    // A SubjectAltName holding an INTEGER instead of GeneralNames.
    [extension("2.5.29.17", seq(integer(1)))],
  );
  out.push({
    path: "broken/extension-unreadable",
    description:
      "Subject Alternative Name that does not contain GeneralNames: the rest of the certificate is read",
    generator,
    validationTime,
    files: { "leaf.pem": pem("CERTIFICATE", unreadable) },
    containers: ["pem"],
    objects: { certificate: 1 },
    fragments: pemFragments("leaf.pem", "certificate"),
    findings: [
      { code: "INPUT.EXTENSION_UNREADABLE", ref: objectId(unreadable) },
    ],
  });

  // Valid DER in the shape of a certificate, but month 13 in notBefore.
  const structure = selfSigned(
    simpleName([ATTR.CN, "month-13.example.test"]),
    utc("261301000000Z"),
    utc("360101000000Z"),
    [],
  );
  out.push({
    path: "broken/structure-invalid",
    description:
      "A certificate whose notBefore names month 13: valid DER, unreadable structure",
    generator,
    validationTime,
    files: { "leaf.pem": pem("CERTIFICATE", structure) },
    containers: ["pem"],
    objects: { certificate: 1 },
    fragments: pemFragments("leaf.pem", "certificate"),
    findings: [{ code: "INPUT.UNREADABLE", ref: "leaf.pem:pem[0]" }],
  });

  const validity: readonly (readonly [
    string,
    string,
    string,
    string,
    string,
  ])[] = [
    [
      "validity-expired",
      "expired a month before the check time",
      "250101000000Z",
      "270501000000Z",
      "VALIDITY.EXPIRED",
    ],
    [
      "validity-not-yet-valid",
      "valid only from a month after the check time",
      "270701000000Z",
      "290101000000Z",
      "VALIDITY.NOT_YET_VALID",
    ],
    [
      "validity-expires-soon",
      "expires ten days after the check time",
      "260101000000Z",
      "270611000000Z",
      "VALIDITY.EXPIRES_SOON",
    ],
  ];
  for (const [path, text, notBefore, notAfter, code] of validity) {
    const der = selfSigned(
      simpleName([ATTR.CN, `${path}.example.test`]),
      utc(notBefore),
      utc(notAfter),
      [EXT.basicConstraints(false)],
    );
    out.push({
      path: `broken/${path}`,
      description: `A certificate that ${text}`,
      generator,
      validationTime,
      files: { "leaf.pem": pem("CERTIFICATE", der) },
      containers: ["pem"],
      objects: { certificate: 1 },
      fragments: pemFragments("leaf.pem", "certificate"),
      findings: [{ code, ref: objectId(der) }],
    });
  }
  return out;
}

/* ------------------------------------------------------------- names */

function namesCases(): CaseSpec[] {
  const leafExtensions = (host: string, critical: boolean) => [
    EXT.basicConstraints(false),
    critical ? extension("2.5.29.17", sanValue(host), true) : EXT.sanDns(host),
  ];
  const cases: readonly (readonly [string, string, Uint8Array, boolean])[] = [
    [
      "names-string-types",
      "Subject with PrintableString, TeletexString, BMPString, UTF8String and IA5String values",
      name(
        [[ATTR.C, printable("DE")]],
        [[ATTR.O, t61("Müller & Söhne")]],
        [[ATTR.OU, bmp("Zürich €")]],
        [[ATTR.DC, ia5("example")]],
        [[ATTR.E, ia5("pki@example.test")]],
        [[ATTR.CN, utf8("Grüße aus Köln")]],
      ),
      false,
    ],
    [
      "names-control-bidi",
      "Subject with a right-to-left override, a zero-width space and a control character, which must be shown, never applied",
      name(
        [[ATTR.O, utf8("Invoice\u0007 Team")]],
        [[ATTR.CN, utf8("secure​-‮fdp.exe")]],
      ),
      false,
    ],
    [
      "names-multivalued",
      "Subject with a multi-valued RDN (CN + UID) and a comma inside a value",
      name(
        [[ATTR.O, utf8("Example, Inc.")]],
        [
          [ATTR.CN, utf8("multi.example.test")],
          ["0.9.2342.19200300.100.1.1", utf8("u-1001")],
        ],
      ),
      false,
    ],
    [
      "names-empty-subject",
      "Empty subject; the name is in a critical Subject Alternative Name",
      seq(),
      true,
    ],
    [
      "names-long",
      "Very long names: a 200-character organisation and ten OUs",
      name(
        [[ATTR.O, utf8(`Example ${"Long Organisation ".repeat(11)}`.trim())]],
        ...Array.from(
          { length: 10 },
          (_, index) =>
            [
              [
                ATTR.OU,
                utf8(
                  `Department ${String(index + 1)} of a very long hierarchy`,
                ),
              ],
            ] as const,
        ),
        [[ATTR.CN, utf8("long.example.test")]],
      ),
      false,
    ],
  ];
  return cases.map(([path, description, subject, criticalSan]) => {
    const host = `${path}.example.test`;
    const der = selfSigned(
      subject,
      utc("260101000000Z"),
      utc("360101000000Z"),
      leafExtensions(host, criticalSan),
    );
    return {
      path: `formats/${path}`,
      description,
      generator,
      validationTime,
      files: { "leaf.pem": pem("CERTIFICATE", der) },
      containers: ["pem"],
      objects: { certificate: 1 },
      fragments: pemFragments("leaf.pem", "certificate"),
    };
  });
}

function sanValue(host: string): Uint8Array {
  return seq(
    Uint8Array.from([0x82, host.length, ...Buffer.from(host, "latin1")]),
  );
}

/* -------------------------------------------------------------- main */

for (const algorithm of algorithms) {
  writeCase(algorithmCase(algorithm));
}
writeCase(foreignCase());
writeCase(pssKeyCase());
for (const spec of [...brokenCases(), ...namesCases()]) {
  writeCase(spec);
}
