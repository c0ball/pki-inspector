// SPDX-License-Identifier: Apache-2.0
/**
 * Generates corpus/formats: encoding variants and repair cases (S-02-13).
 * A small chain (root, intermediate, leaf) is built from the fixed test keys;
 * every case is one way to hand these objects to the app.
 *
 *   pnpm --filter @pki-inspector/corpus-gen formats
 *
 * Needs OpenSSL 3 on PATH for the cases that real OpenSSL output is about.
 * ECDSA signatures are random, so a new run changes the bytes; the corpus is
 * committed and never regenerated in CI.
 */
import "reflect-metadata";
import * as x509 from "@peculiar/x509";
import { execFileSync } from "node:child_process";
import { createPrivateKey, createPublicKey, webcrypto } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { corpusRoot, keyPath, repositoryRoot } from "./paths.ts";

const formatsRoot = join(corpusRoot, "formats");
const generator = "tools/corpus-gen/src/formats.ts";
const validationTime = "2027-01-01T00:00:00Z";
x509.cryptoProvider.set(webcrypto);

/* ------------------------------------------------------------- the chain */

interface Party {
  readonly name: string;
  readonly keyFile: string;
  readonly privateKey: CryptoKey;
  readonly publicKey: CryptoKey;
  readonly algorithm: { readonly name: string; readonly hash: string };
}

async function party(name: string, keyFile: string): Promise<Party> {
  const pem = readFileSync(keyPath(keyFile), "utf8");
  const key = createPrivateKey(pem);
  const pkcs8 = key.export({ type: "pkcs8", format: "der" });
  const spki = createPublicKey(key).export({ type: "spki", format: "der" });
  const algorithm = keyFile.startsWith("rsa")
    ? { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }
    : { name: "ECDSA", hash: "SHA-384" };
  const importAlgorithm = keyFile.startsWith("rsa")
    ? { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }
    : { name: "ECDSA", namedCurve: keyFile === "ec-p384" ? "P-384" : "P-256" };
  return {
    name,
    keyFile,
    privateKey: await webcrypto.subtle.importKey(
      "pkcs8",
      pkcs8,
      importAlgorithm,
      true,
      ["sign"],
    ),
    publicKey: await webcrypto.subtle.importKey(
      "spki",
      spki,
      importAlgorithm,
      true,
      ["verify"],
    ),
    algorithm,
  };
}

async function issue(
  subject: Party,
  issuer: Party,
  serial: string,
  notBefore: string,
  notAfter: string,
  ca: boolean,
  sans: readonly string[] = [],
): Promise<x509.X509Certificate> {
  const extensions: x509.Extension[] = [
    new x509.BasicConstraintsExtension(ca, ca ? 0 : undefined, true),
    new x509.KeyUsagesExtension(
      // eslint-disable-next-line @typescript-eslint/no-unsafe-enum-assignment -- bit flags combine into values the enum does not list
      ca
        ? x509.KeyUsageFlags.keyCertSign | x509.KeyUsageFlags.cRLSign
        : x509.KeyUsageFlags.digitalSignature,
      true,
    ),
    await x509.SubjectKeyIdentifierExtension.create(subject.publicKey),
    await x509.AuthorityKeyIdentifierExtension.create(issuer.publicKey),
  ];
  if (sans.length > 0) {
    extensions.push(
      new x509.SubjectAlternativeNameExtension(
        sans.map((value) => ({ type: "dns" as const, value })),
      ),
    );
  }
  return x509.X509CertificateGenerator.create({
    serialNumber: serial,
    subject: subject.name,
    issuer: issuer.name,
    notBefore: new Date(notBefore),
    notAfter: new Date(notAfter),
    publicKey: subject.publicKey,
    signingKey: issuer.privateKey,
    signingAlgorithm: issuer.algorithm,
    extensions,
  });
}

/* ---------------------------------------------------------- case writing */

interface ExpectedFragment {
  readonly ref: string;
  readonly type: string;
  readonly role?: string;
  readonly repairs?: readonly string[];
}

interface Case {
  readonly name: string;
  readonly description: string;
  readonly files: Readonly<Record<string, string | Uint8Array>>;
  readonly containers: readonly string[];
  readonly objects: { certificate?: number; csr?: number; privateKey?: number };
  readonly fragments: readonly ExpectedFragment[];
  readonly findings?: readonly { code: string; ref?: string }[];
  readonly crossCheck?: string;
}

function writeCase(entry: Case): void {
  const directory = join(formatsRoot, entry.name);
  rmSync(directory, { recursive: true, force: true });
  mkdirSync(directory, { recursive: true });
  for (const [file, content] of Object.entries(entry.files)) {
    writeFileSync(join(directory, file), content);
  }
  const definition = {
    $schema: "../../case.schema.json",
    description: entry.description,
    inputs: Object.keys(entry.files),
    validationTime,
    generator,
    ...(entry.crossCheck === undefined ? {} : { crossCheck: entry.crossCheck }),
    expect: {
      containers: [...entry.containers].sort(),
      objects: entry.objects,
      fragments: entry.fragments,
      findings: entry.findings ?? [],
    },
  };
  writeFileSync(
    join(directory, "case.json"),
    `${JSON.stringify(definition, null, 2)}\n`,
  );
  console.log(`wrote ${relative(repositoryRoot, directory)}`);
}

const der = (certificate: x509.X509Certificate): Uint8Array =>
  new Uint8Array(certificate.rawData);

function pem(label: string, bytes: Uint8Array, width = 64, eol = "\n"): string {
  const lines =
    Buffer.from(bytes)
      .toString("base64")
      .match(new RegExp(`.{1,${String(width)}}`, "gu")) ?? [];
  return [
    `-----BEGIN ${label}-----`,
    ...lines,
    `-----END ${label}-----`,
    "",
  ].join(eol);
}

function openssl(args: readonly string[], input?: string | Uint8Array): Buffer {
  return execFileSync("openssl", args, {
    input,
    stdio: ["pipe", "pipe", "pipe"],
  });
}

/* ------------------------------------------------------------------ main */

const work = mkdtempSync(join(tmpdir(), "corpus-formats-"));
try {
  const root = await party(
    "CN=Example Formats Root, O=PKI Inspector Tests",
    "ec-p384",
  );
  const intermediate = await party(
    "CN=Example Formats Intermediate, O=PKI Inspector Tests",
    "rsa-2048",
  );
  const leaf = await party("CN=formats.example.test", "ec-p256");

  const rootCert = await issue(
    root,
    root,
    "0a01",
    "2025-01-01T00:00:00Z",
    "2045-01-01T00:00:00Z",
    true,
  );
  const intermediateCert = await issue(
    intermediate,
    root,
    "0a02",
    "2025-01-01T00:00:00Z",
    "2040-01-01T00:00:00Z",
    true,
  );
  const leafCert = await issue(
    leaf,
    intermediate,
    "0a03",
    "2026-06-01T00:00:00Z",
    "2027-06-01T00:00:00Z",
    false,
    ["formats.example.test"],
  );

  const [leafDer, intermediateDer, rootDer] = [
    der(leafCert),
    der(intermediateCert),
    der(rootCert),
  ];
  const chainPem = [
    pem("CERTIFICATE", leafDer),
    pem("CERTIFICATE", intermediateDer),
    pem("CERTIFICATE", rootDer),
  ].join("");
  const chainRefs = (file: string): ExpectedFragment[] =>
    [0, 1, 2].map((index) => ({
      ref: `${file}:pem[${String(index)}]`,
      type: "certificate",
    }));
  const three = { certificate: 3 };

  const files = (name: string, content: string | Uint8Array): string => {
    const path = join(work, name);
    writeFileSync(path, content);
    return path;
  };
  const leafPemPath = files("leaf.pem", pem("CERTIFICATE", leafDer));
  const chainPemPath = files("chain.pem", chainPem);
  const keyPem = readFileSync(keyPath("ec-p256"), "utf8");
  const keyPemPath = files("key.pem", keyPem);

  writeCase({
    name: "pem-lf",
    description: "PEM bundle leaf, intermediate, root with LF line endings",
    files: { "chain.pem": chainPem },
    containers: ["pem"],
    objects: three,
    fragments: chainRefs("chain.pem"),
  });

  writeCase({
    name: "pem-crlf",
    description: "PEM bundle with CRLF line endings, valid PEM and no repair",
    files: { "chain.pem": chainPem.replaceAll("\n", "\r\n") },
    containers: ["pem"],
    objects: three,
    fragments: chainRefs("chain.pem"),
  });

  const repaired = (file: string, repair: string): ExpectedFragment[] =>
    chainRefs(file).map((fragment) => ({ ...fragment, repairs: [repair] }));
  const repairFindings = (file: string): { code: string; ref: string }[] =>
    [0, 1, 2].map((index) => ({
      code: "INPUT.REPAIRED",
      ref: `${file}:pem[${String(index)}]`,
    }));

  writeCase({
    name: "pem-escaped-newlines",
    description:
      "PEM copied out of a JSON string: literal \\n instead of line breaks",
    files: { "chain.txt": chainPem.replaceAll("\n", "\\n") },
    containers: ["pem"],
    objects: three,
    fragments: repaired("chain.txt", "escaped-newlines"),
    findings: repairFindings("chain.txt"),
  });

  writeCase({
    name: "pem-one-line",
    description: "Each PEM block on one line, as in environment variables",
    files: {
      "chain.txt": [leafDer, intermediateDer, rootDer]
        .map(
          (bytes) =>
            `-----BEGIN CERTIFICATE----- ${Buffer.from(bytes).toString("base64")} -----END CERTIFICATE-----`,
        )
        .join("\n"),
    },
    containers: ["pem"],
    objects: three,
    fragments: repaired("chain.txt", "missing-line-breaks"),
    findings: repairFindings("chain.txt"),
  });

  writeCase({
    name: "pem-indented",
    description: "PEM indented by four spaces, as pasted from YAML",
    files: {
      "chain.yaml.txt": chainPem
        .split("\n")
        .map((line) => (line === "" ? line : `    ${line}`))
        .join("\n"),
    },
    containers: ["pem"],
    objects: three,
    fragments: repaired("chain.yaml.txt", "whitespace"),
    findings: repairFindings("chain.yaml.txt"),
  });

  writeCase({
    name: "pem-line-length-76",
    description: "PEM with MIME line length 76 instead of 64",
    files: {
      "chain.pem": [leafDer, intermediateDer, rootDer]
        .map((bytes) => pem("CERTIFICATE", bytes, 76))
        .join(""),
    },
    containers: ["pem"],
    objects: three,
    fragments: repaired("chain.pem", "line-length"),
    findings: repairFindings("chain.pem"),
  });

  const utf16 = Buffer.concat([
    Buffer.from([0xff, 0xfe]),
    Buffer.from(chainPem.replaceAll("\n", "\r\n"), "utf16le"),
  ]);
  writeCase({
    name: "utf16-bom",
    description:
      "PEM bundle saved as UTF-16 LE with BOM, as PowerShell writes it",
    files: { "chain.pem": new Uint8Array(utf16) },
    containers: ["pem"],
    objects: three,
    fragments: chainRefs("chain.pem"),
  });

  writeCase({
    name: "x509-text",
    description:
      "Output of openssl x509 -text: the dump before the PEM block is not a repair",
    files: {
      "leaf.txt": openssl(["x509", "-in", leafPemPath, "-text"]).toString(
        "utf8",
      ),
    },
    containers: ["pem"],
    objects: { certificate: 1 },
    fragments: [{ ref: "leaf.txt:pem[0]", type: "certificate" }],
  });

  const sClient = [
    "CONNECTED(00000003)",
    "depth=1 CN = Example Formats Intermediate, O = PKI Inspector Tests",
    "verify error:num=20:unable to get local issuer certificate",
    "---",
    "Certificate chain",
    " 0 s:CN = formats.example.test",
    "   i:CN = Example Formats Intermediate, O = PKI Inspector Tests",
    pem("CERTIFICATE", leafDer).trimEnd(),
    " 1 s:CN = Example Formats Intermediate, O = PKI Inspector Tests",
    "   i:CN = Example Formats Root, O = PKI Inspector Tests",
    pem("CERTIFICATE", intermediateDer).trimEnd(),
    "---",
    "Server certificate",
    "subject=CN = formats.example.test",
    "---",
    "SSL handshake has read 2312 bytes and written 389 bytes",
    "Verify return code: 20 (unable to get local issuer certificate)",
    "",
  ].join("\n");
  writeCase({
    name: "s-client-showcerts",
    description:
      "Output of openssl s_client -showcerts with text around the blocks",
    files: { "s_client.txt": sClient },
    containers: ["pem"],
    objects: { certificate: 2 },
    fragments: [
      { ref: "s_client.txt:pem[0]", type: "certificate" },
      { ref: "s_client.txt:pem[1]", type: "certificate" },
    ],
  });

  const bag = [
    "Bag Attributes",
    "    localKeyID: 01 00 00 00",
    "    friendlyName: formats.example.test",
    "subject=CN = formats.example.test",
    "issuer=CN = Example Formats Intermediate, O = PKI Inspector Tests",
    pem("CERTIFICATE", leafDer).trimEnd(),
    "Bag Attributes: <No Attributes>",
    "subject=CN = Example Formats Intermediate, O = PKI Inspector Tests",
    "issuer=CN = Example Formats Root, O = PKI Inspector Tests",
    pem("CERTIFICATE", intermediateDer),
  ].join("\n");
  writeCase({
    name: "bag-attributes",
    description: "Output of openssl pkcs12 -nokeys with Bag Attributes",
    files: { "export.pem": bag },
    containers: ["pem"],
    objects: { certificate: 2 },
    fragments: [
      { ref: "export.pem:pem[0]", type: "certificate" },
      { ref: "export.pem:pem[1]", type: "certificate" },
    ],
  });

  const csrDer = new Uint8Array(
    openssl([
      "req",
      "-new",
      "-key",
      keyPemPath,
      "-subj",
      "/CN=formats.example.test",
      "-outform",
      "DER",
    ]),
  );
  const ecParameters = openssl(["ecparam", "-name", "prime256v1"]).toString(
    "utf8",
  );
  const sec1 = openssl(["ec", "-in", keyPemPath]).toString("utf8");
  writeCase({
    name: "mixed-blocks",
    description:
      "Certificate, EC parameters, SEC1 key and CSR in one file; EC PARAMETERS are skipped",
    files: {
      "mixed.pem": [
        pem("CERTIFICATE", leafDer),
        ecParameters,
        sec1,
        pem("CERTIFICATE REQUEST", csrDer),
      ].join(""),
    },
    containers: ["pem"],
    objects: { certificate: 1, csr: 1, privateKey: 1 },
    fragments: [
      { ref: "mixed.pem:pem[0]", type: "certificate" },
      { ref: "mixed.pem:pem[2]", type: "private-key" },
      { ref: "mixed.pem:pem[3]", type: "csr" },
    ],
    findings: [{ code: "INPUT.PRIVATE_KEY", ref: "mixed.pem" }],
  });

  writeCase({
    name: "base64-no-header",
    description:
      "Certificate as Base64 without PEM header, as ipa cert-show prints it",
    files: { "leaf.b64": `${Buffer.from(leafDer).toString("base64")}\n` },
    containers: ["base64"],
    objects: { certificate: 1 },
    fragments: [{ ref: "leaf.b64", type: "certificate" }],
  });

  writeCase({
    name: "der-certificate",
    description: "Plain DER certificate",
    files: { "leaf.der": leafDer },
    containers: ["der"],
    objects: { certificate: 1 },
    fragments: [{ ref: "leaf.der", type: "certificate" }],
  });

  const concatenated = new Uint8Array([
    ...leafDer,
    ...intermediateDer,
    ...rootDer,
  ]);
  writeCase({
    name: "der-concatenated",
    description: "Three DER certificates concatenated in one file",
    files: { "chain.der": concatenated },
    containers: ["der"],
    objects: three,
    fragments: [0, 1, 2].map(() => ({ ref: "chain.der", type: "certificate" })),
  });

  const p7Der = new Uint8Array(
    new x509.X509Certificates([leafCert, intermediateCert, rootCert]).export(
      "raw",
    ),
  );
  const p7Entries = (parent: string): ExpectedFragment[] => [
    { ref: parent, type: "pkcs7" },
    ...[0, 1, 2].map((index) => ({
      ref: `${parent}/p7[${String(index)}]`,
      type: "certificate",
    })),
  ];
  writeCase({
    name: "pkcs7-der",
    description: "Certificates-only PKCS#7 as DER .p7b",
    files: { "chain.p7b": p7Der },
    containers: ["pkcs7"],
    objects: three,
    fragments: p7Entries("chain.p7b"),
  });
  writeCase({
    name: "pkcs7-pem",
    description: "PKCS#7 as PEM with the label PKCS7",
    files: { "chain.p7c": pem("PKCS7", p7Der) },
    containers: ["pem"],
    objects: three,
    fragments: p7Entries("chain.p7c:pem[0]"),
  });
  writeCase({
    name: "pkcs7-cms-label",
    description: "PKCS#7 as PEM with the label CMS",
    files: { "chain.pem": pem("CMS", p7Der) },
    containers: ["pem"],
    objects: three,
    fragments: p7Entries("chain.pem:pem[0]"),
  });
  writeCase({
    name: "pkcs7-labelled-certificate",
    description:
      "PKCS#7 under BEGIN CERTIFICATE, as some portals deliver it; read by content",
    files: { "certificate.crt": pem("CERTIFICATE", p7Der) },
    containers: ["pem"],
    objects: three,
    fragments: p7Entries("certificate.crt:pem[0]"),
    findings: [{ code: "INPUT.LABEL_MISMATCH", ref: "certificate.crt:pem[0]" }],
  });

  const crl = await x509.X509CrlGenerator.create({
    issuer: root.name,
    thisUpdate: new Date("2026-12-01T00:00:00Z"),
    nextUpdate: new Date("2027-12-01T00:00:00Z"),
    signingKey: root.privateKey,
    signingAlgorithm: root.algorithm,
  });
  const crlPemPath = files(
    "root.crl",
    pem("X509 CRL", new Uint8Array(crl.rawData)),
  );
  const p7WithCrl = new Uint8Array(
    openssl([
      "crl2pkcs7",
      "-in",
      crlPemPath,
      "-certfile",
      chainPemPath,
      "-outform",
      "DER",
    ]),
  );
  writeCase({
    name: "pkcs7-with-crl",
    description:
      "PKCS#7 with certificates and a CRL; only the certificates are read",
    files: { "bundle.p7b": p7WithCrl },
    containers: ["pkcs7"],
    objects: three,
    fragments: p7Entries("bundle.p7b"),
    findings: [{ code: "INPUT.PKCS7_EXTRA_CONTENT", ref: "bundle.p7b" }],
    crossCheck:
      "Created with openssl crl2pkcs7 -in root.crl -certfile chain.pem",
  });

  writeCase({
    name: "duplicate-in-bundle",
    description: "The intermediate appears twice in one PEM bundle",
    files: {
      "fullchain.pem": [
        pem("CERTIFICATE", leafDer),
        pem("CERTIFICATE", intermediateDer),
        pem("CERTIFICATE", intermediateDer),
      ].join(""),
    },
    containers: ["pem"],
    objects: { certificate: 2 },
    fragments: chainRefs("fullchain.pem"),
    findings: [{ code: "CHAIN.DUPLICATE", ref: "fullchain.pem:pem[2]" }],
  });

  const encryptedPkcs8 = openssl([
    "pkcs8",
    "-topk8",
    "-in",
    keyPemPath,
    "-passout",
    "pass:test-only",
  ]).toString("utf8");
  const legacyEncrypted = openssl([
    "rsa",
    "-in",
    keyPath("rsa-2048"),
    "-aes128",
    "-traditional",
    "-passout",
    "pass:test-only",
  ]).toString("utf8");
  writeCase({
    name: "encrypted-keys",
    description:
      "Encrypted PKCS#8 and a legacy PEM key with Proc-Type; recognised, not decrypted",
    files: { "encrypted.pem": encryptedPkcs8, "legacy.key": legacyEncrypted },
    containers: ["pem", "pem"],
    objects: { privateKey: 2 },
    fragments: [
      { ref: "encrypted.pem:pem[0]", type: "private-key" },
      { ref: "legacy.key:pem[0]", type: "private-key" },
    ],
    findings: [
      { code: "INPUT.ENCRYPTED_KEY", ref: "encrypted.pem" },
      { code: "INPUT.ENCRYPTED_KEY", ref: "legacy.key" },
    ],
  });

  const p12 = new Uint8Array(
    openssl([
      "pkcs12",
      "-export",
      "-inkey",
      keyPemPath,
      "-in",
      leafPemPath,
      "-passout",
      "pass:test-only",
    ]),
  );
  writeCase({
    name: "not-yet-supported",
    description:
      "PKCS#12, a CRL and a lone public key are recognised but not read",
    files: {
      "store.p12": p12,
      "root.crl": new Uint8Array(crl.rawData),
      "public.pem": openssl(["pkey", "-in", keyPemPath, "-pubout"]).toString(
        "utf8",
      ),
    },
    containers: ["der", "der", "pem"],
    objects: {},
    fragments: [
      { ref: "store.p12", type: "pkcs12" },
      { ref: "root.crl", type: "crl" },
      { ref: "public.pem:pem[0]", type: "public-key" },
    ],
    findings: [
      { code: "INPUT.NOT_YET_SUPPORTED", ref: "store.p12" },
      { code: "INPUT.NOT_YET_SUPPORTED", ref: "root.crl" },
      { code: "INPUT.NOT_YET_SUPPORTED", ref: "public.pem:pem[0]" },
    ],
  });

  writeCase({
    name: "unrecognized",
    description:
      "An OpenSSH key, a PGP block, plain notes and a PNG are not PKI objects",
    files: {
      id_ed25519:
        "-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQAAAAAAAAABAAAAMwAAAAtzc2gtZW\n-----END OPENSSH PRIVATE KEY-----\n",
      "signature.asc":
        "-----BEGIN PGP SIGNATURE-----\n\niHUEARYKAB0WIQQ=\n=abcd\n-----END PGP SIGNATURE-----\n",
      "notes.txt": "Rollout of the new issuing CA is planned for Monday.\n",
      "logo.png": new Uint8Array([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48,
        0x44, 0x52,
      ]),
    },
    containers: ["pem", "pem", "unknown", "unknown"],
    objects: {},
    fragments: [
      { ref: "id_ed25519:pem[0]", type: "unknown" },
      { ref: "signature.asc:pem[0]", type: "unknown" },
      { ref: "notes.txt", type: "unknown" },
      { ref: "logo.png", type: "unknown" },
    ],
    findings: [
      { code: "INPUT.UNRECOGNIZED", ref: "id_ed25519:pem[0]" },
      { code: "INPUT.UNRECOGNIZED", ref: "signature.asc:pem[0]" },
      { code: "INPUT.UNRECOGNIZED", ref: "notes.txt" },
      { code: "INPUT.UNRECOGNIZED", ref: "logo.png" },
    ],
  });

  const leafPem = pem("CERTIFICATE", leafDer);
  const lines = leafPem.split("\n");
  writeCase({
    name: "unreadable",
    description:
      "A cut-off certificate, invalid Base64 and a block without END",
    files: {
      "cut.pem": [...lines.slice(0, 4), lines[lines.length - 2], ""].join("\n"),
      "broken.pem":
        "-----BEGIN CERTIFICATE-----\nMIIB*not*base64*at*all\n-----END CERTIFICATE-----\n",
      "unfinished.pem": `${lines.slice(0, -2).join("\n")}\n`,
    },
    containers: ["pem", "pem", "pem"],
    objects: {},
    fragments: [
      { ref: "cut.pem:pem[0]", type: "unknown" },
      { ref: "broken.pem:pem[0]", type: "unknown" },
      { ref: "unfinished.pem:pem[0]", type: "unknown" },
    ],
    findings: [
      { code: "INPUT.UNREADABLE", ref: "cut.pem:pem[0]" },
      { code: "INPUT.UNREADABLE", ref: "broken.pem:pem[0]" },
      { code: "INPUT.UNREADABLE", ref: "unfinished.pem:pem[0]" },
    ],
  });

  let nested: unknown = { certificate: leafPem };
  for (let depth = 0; depth < 70; depth += 1) {
    nested = { level: depth, next: nested };
  }
  writeCase({
    name: "json-depth-limit",
    description:
      "JSON nested deeper than 64 levels; the deep part is not visited",
    files: { "deep.json": JSON.stringify({ outer: leafPem, nested }) },
    containers: ["json"],
    objects: { certificate: 1 },
    fragments: [
      { ref: "deep.json:outer", type: "certificate" },
      { ref: "deep.json", type: "unknown" },
    ],
    findings: [{ code: "INPUT.LIMIT_EXCEEDED", ref: "deep.json" }],
  });

  writeCase({
    name: "trusted-certificate",
    description:
      "OpenSSL TRUSTED CERTIFICATE with trust settings after the certificate",
    files: {
      "root-trusted.pem": openssl([
        "x509",
        "-in",
        files("root.pem", pem("CERTIFICATE", rootDer)),
        "-trustout",
        "-addtrust",
        "serverAuth",
      ]).toString("utf8"),
    },
    containers: ["pem"],
    objects: { certificate: 1 },
    fragments: [{ ref: "root-trusted.pem:pem[0]", type: "certificate" }],
  });

  writeCase({
    name: "kubernetes-secret",
    description: 'Kubernetes TLS secret: Base64 of PEM in data["tls.crt"]',
    files: {
      "secret.json": `${JSON.stringify(
        {
          apiVersion: "v1",
          kind: "Secret",
          type: "kubernetes.io/tls",
          metadata: { name: "formats-tls" },
          data: { "tls.crt": Buffer.from(chainPem).toString("base64") },
        },
        null,
        2,
      )}\n`,
    },
    containers: ["json"],
    objects: three,
    fragments: [0, 1, 2].map((index) => ({
      ref: `secret.json:data["tls.crt"]#${String(index)}`,
      type: "certificate",
    })),
  });
} finally {
  rmSync(work, { recursive: true, force: true });
}
