// SPDX-License-Identifier: Apache-2.0
/**
 * Generates the analysis cases of sprint 4 (S-04-14): broken signatures,
 * names and key identifiers, bundle order, unrelated certificates, a cycle,
 * a CSR with a broken signature, a Vault response after a CA rotation, a key
 * rollover, a cross-signed intermediate, RSA keys of 1024 and 8192 bits, a
 * leaf with four paths, a chain beyond the depth limit, the comparisons of
 * CSR, certificate and key (sprint 6), names for the OpenSSL configuration
 * of "Extract CSR" (sprint 7), the performance bundle, the algorithm
 * findings of sprint 9 and the ML-DSA cases of sprint 10 (OpenSSL 3.5 or
 * newer writes their key formats).
 *
 *   pnpm --filter @pki-inspector/corpus-gen analysis                 # all cases
 *   pnpm --filter @pki-inspector/corpus-gen analysis <case path> ... # only these
 *
 * Every case names its own aliases, paths and findings, because it breaks
 * the structure on purpose. Keys are made per run; only the comparison cases
 * write one, generated for the test and protecting nothing. Run
 * `crosscheck` afterwards for the OpenSSL values and the verdict per link.
 */
import { execFileSync } from "node:child_process";
import { generateKeyPairSync, type KeyObject } from "node:crypto";
import {
  type CaseSpec,
  type ExpectedFragment,
  objectId,
  pemFragments,
  writeCase,
} from "./cases.ts";
import {
  ATTR,
  EXT,
  KU,
  certificate,
  csr,
  ctx,
  extension,
  keyIdOf,
  name,
  oid,
  pem,
  prim,
  printable,
  seq,
  signer,
  simpleName,
  spkiOf,
  utc,
  utf8,
} from "./x509build.ts";

const generator = "tools/corpus-gen/src/analysis.ts";
const validationTime = "2027-06-01T00:00:00Z";

/* ----------------------------------------------------------- toolkit */

interface Cert {
  readonly alias: string;
  readonly der: Uint8Array;
  readonly subject: Uint8Array;
  readonly key: KeyObject;
  readonly spki: Uint8Array;
}

const newKey = (): KeyObject =>
  generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey;
let serial = 0x100;

interface Options {
  readonly key?: KeyObject;
  readonly subject?: Uint8Array;
  /** Issuer name written into the certificate, if not the issuer's subject. */
  readonly issuerName?: Uint8Array;
  /** Authority key identifier, if not the issuer's. */
  readonly aki?: Uint8Array;
  readonly notAfter?: string;
  /** Sign with this key instead of the issuer's (e.g. self-issued links). */
  readonly signingKey?: KeyObject;
  /** Further extensions after the standard ones (sprint 6). */
  readonly extensions?: readonly Uint8Array[];
  /** Hash of the issuer's signature; SHA-1 only to report it (sprint 9). */
  readonly hash?: "sha1";
}

function issue(
  alias: string,
  cn: string,
  issuer: Cert | null,
  ca: boolean,
  options: Options = {},
): Cert {
  const key = options.key ?? newKey();
  const spki = spkiOf(key);
  const subject =
    options.subject ??
    simpleName([ATTR.O, "PKI Inspector Tests"], [ATTR.CN, cn]);
  const issuerSubject = options.issuerName ?? issuer?.subject ?? subject;
  const issuerSpki = issuer?.spki ?? spki;
  serial += 1;
  const der = certificate({
    serial: serial.toString(16),
    issuer: issuerSubject,
    subject,
    notBefore: utc("260101000000Z"),
    notAfter: utc(options.notAfter ?? (ca ? "360101000000Z" : "280601000000Z")),
    spki,
    extensions: [
      EXT.basicConstraints(ca),
      EXT.keyUsage(ca ? [KU.keyCertSign, KU.cRLSign] : [KU.digitalSignature]),
      EXT.ski(spki),
      ...(issuer === null && options.aki === undefined
        ? []
        : [
            extension(
              "2.5.29.35",
              seq(prim(0, options.aki ?? keyIdOf(issuerSpki))),
            ),
          ]),
      ...(options.extensions ?? []),
    ],
    signer: signer(
      options.signingKey ?? issuer?.key ?? key,
      options.hash === undefined ? {} : { hash: options.hash },
    ),
  });
  return { alias, der, subject, key, spki };
}

/** The same bytes with the last byte of the signature changed. */
function corrupt(cert: Cert): Cert {
  const der = cert.der.slice();
  der[der.length - 1] = (der[der.length - 1] ?? 0) ^ 0x01;
  return { ...cert, der };
}

const aliasesOf = (...certs: readonly Cert[]): Record<string, string> =>
  Object.fromEntries(certs.map((cert) => [cert.alias, objectId(cert.der)]));

const bundle = (...certs: readonly Cert[]): string =>
  certs.map((cert) => pem("CERTIFICATE", cert.der)).join("");

function chain(prefix: string): { root: Cert; intermediate: Cert } {
  const root = issue("root", `${prefix} Root`, null, true);
  const intermediate = issue(
    "intermediate",
    `${prefix} Intermediate`,
    root,
    true,
  );
  return { root, intermediate };
}

function base(
  path: string,
  description: string,
  files: Record<string, string>,
): Pick<
  CaseSpec,
  | "path"
  | "description"
  | "generator"
  | "validationTime"
  | "files"
  | "containers"
> {
  return {
    path,
    description,
    generator,
    validationTime,
    files,
    containers: Object.keys(files).map(() => "pem"),
  };
}

const certFragments = (file: string, count: number): ExpectedFragment[] =>
  pemFragments(file, ...Array<string>(count).fill("certificate"));

/* ------------------------------------------------------------- cases */

function signatureInvalid(): CaseSpec {
  const { root, intermediate } = chain("Broken Signature");
  const leaf = corrupt(
    issue("leaf", "signature.example.test", intermediate, false),
  );
  return {
    ...base(
      "broken/signature-invalid",
      "A leaf whose signature does not match its named issuer",
      {
        "leaf.pem": bundle(leaf),
        "chain.pem": bundle(intermediate, root),
      },
    ),
    objects: { certificate: 3 },
    fragments: [
      ...certFragments("leaf.pem", 1),
      ...certFragments("chain.pem", 2),
    ],
    aliases: aliasesOf(root, intermediate, leaf),
    paths: [
      ["leaf", "missing"],
      ["intermediate", "root"],
    ],
    edges: [["leaf", "intermediate"]],
    findings: [{ code: "SIG.INVALID", ref: "leaf->intermediate" }],
  };
}

function selfSignatureInvalid(): CaseSpec {
  const root = corrupt(issue("root", "Broken Self-Signature Root", null, true));
  return {
    ...base(
      "broken/self-signature-invalid",
      "A root whose self-signature is broken",
      { "root.pem": bundle(root) },
    ),
    objects: { certificate: 1 },
    fragments: certFragments("root.pem", 1),
    aliases: aliasesOf(root),
    paths: [["root"]],
    findings: [{ code: "SIG.SELF_INVALID", ref: "root" }],
  };
}

function keyIdMismatch(): CaseSpec {
  const { root, intermediate } = chain("Key ID Mismatch");
  const leaf = issue("leaf", "key-id.example.test", intermediate, false, {
    aki: Uint8Array.from({ length: 20 }, (_, i) => i),
  });
  return {
    ...base(
      "broken/key-id-mismatch",
      "A leaf whose Authority Key ID differs from its issuer's Subject Key ID",
      {
        "chain.pem": bundle(leaf, intermediate, root),
      },
    ),
    objects: { certificate: 3 },
    fragments: certFragments("chain.pem", 3),
    aliases: aliasesOf(root, intermediate, leaf),
    paths: [["leaf", "intermediate", "root"]],
    findings: [{ code: "CHAIN.KEY_ID_MISMATCH", ref: "leaf->intermediate" }],
  };
}

function nameMismatch(): CaseSpec {
  const { root, intermediate } = chain("Name Mismatch");
  const leaf = issue("leaf", "name.example.test", intermediate, false, {
    issuerName: simpleName(
      [ATTR.O, "PKI Inspector Tests"],
      [ATTR.CN, "Renamed Intermediate"],
    ),
  });
  return {
    ...base(
      "broken/name-mismatch",
      "A leaf signed by its issuer, with the issuer's key identifier but another issuer name",
      {
        "chain.pem": bundle(leaf, intermediate, root),
      },
    ),
    objects: { certificate: 3 },
    fragments: certFragments("chain.pem", 3),
    aliases: aliasesOf(root, intermediate, leaf),
    paths: [["leaf", "intermediate", "root"]],
    findings: [{ code: "CHAIN.NAME_MISMATCH", ref: "leaf->intermediate" }],
  };
}

function nameEncoding(): CaseSpec {
  const { root, intermediate } = chain("Name Encoding");
  const leaf = issue("leaf", "encoding.example.test", intermediate, false, {
    issuerName: name(
      [[ATTR.O, printable("PKI Inspector Tests")]],
      [[ATTR.CN, printable("Name Encoding Intermediate")]],
    ),
  });
  return {
    ...base(
      "broken/name-encoding-differs",
      "Issuer name as PrintableString, the issuer's subject as UTF8String",
      {
        "chain.pem": bundle(leaf, intermediate, root),
      },
    ),
    objects: { certificate: 3 },
    fragments: certFragments("chain.pem", 3),
    aliases: aliasesOf(root, intermediate, leaf),
    paths: [["leaf", "intermediate", "root"]],
    findings: [
      { code: "CHAIN.NAME_ENCODING_DIFFERS", ref: "leaf->intermediate" },
    ],
  };
}

function order(): CaseSpec {
  const { root, intermediate } = chain("Bundle Order");
  const leaf = issue("leaf", "order.example.test", intermediate, false);
  return {
    ...base(
      "broken/order",
      "A bundle with the root first, then the leaf, then the intermediate",
      {
        "bundle.pem": bundle(root, leaf, intermediate),
      },
    ),
    objects: { certificate: 3 },
    fragments: certFragments("bundle.pem", 3),
    aliases: aliasesOf(root, intermediate, leaf),
    paths: [["leaf", "intermediate", "root"]],
    findings: [{ code: "CHAIN.ORDER", ref: "bundle.pem:pem[2]" }],
  };
}

function unrelated(): CaseSpec {
  const { root, intermediate } = chain("Unrelated Bundle");
  const leaf = issue("leaf", "unrelated.example.test", intermediate, false);
  const stranger = issue("stranger", "Some Other Root", null, true);
  return {
    ...base(
      "broken/unrelated-in-bundle",
      "A bundle with a root that belongs to no path of its leaf",
      {
        "bundle.pem": bundle(leaf, intermediate, root, stranger),
      },
    ),
    objects: { certificate: 4 },
    fragments: certFragments("bundle.pem", 4),
    aliases: aliasesOf(root, intermediate, leaf, stranger),
    paths: [["leaf", "intermediate", "root"], ["stranger"]],
    findings: [{ code: "CHAIN.UNRELATED_IN_BUNDLE", ref: "bundle.pem:pem[3]" }],
  };
}

function cycle(): CaseSpec {
  const keyA = newKey();
  const keyB = newKey();
  const nameA = simpleName(
    [ATTR.O, "PKI Inspector Tests"],
    [ATTR.CN, "Cycle CA A"],
  );
  const nameB = simpleName(
    [ATTR.O, "PKI Inspector Tests"],
    [ATTR.CN, "Cycle CA B"],
  );
  const stubA: Cert = {
    alias: "ca-a",
    der: new Uint8Array(),
    subject: nameA,
    key: keyA,
    spki: spkiOf(keyA),
  };
  const stubB: Cert = {
    alias: "ca-b",
    der: new Uint8Array(),
    subject: nameB,
    key: keyB,
    spki: spkiOf(keyB),
  };
  const a = issue("ca-a", "Cycle CA A", stubB, true, { key: keyA });
  const b = issue("ca-b", "Cycle CA B", stubA, true, { key: keyB });
  const leaf = issue("leaf", "cycle.example.test", stubA, false);
  return {
    ...base(
      "broken/cycle",
      "Two CAs that issue each other, and a leaf below them",
      {
        "leaf.pem": bundle(leaf),
        "ca-a.pem": bundle(a),
        "ca-b.pem": bundle(b),
      },
    ),
    objects: { certificate: 3 },
    fragments: [
      ...certFragments("leaf.pem", 1),
      ...certFragments("ca-a.pem", 1),
      ...certFragments("ca-b.pem", 1),
    ],
    aliases: aliasesOf(a, b, leaf),
    paths: [["leaf", "ca-a", "ca-b", "ca-a"]],
    findings: [{ code: "CHAIN.CYCLE", ref: "ca-a" }],
  };
}

function csrInvalid(): CaseSpec {
  const key = newKey();
  const request = csr({
    subject: simpleName([ATTR.CN, "csr.example.test"]),
    spki: spkiOf(key),
    extensions: [EXT.sanDns("csr.example.test")],
    signer: signer(key),
  });
  const broken = request.slice();
  broken[broken.length - 1] = (broken[broken.length - 1] ?? 0) ^ 0x01;
  return {
    ...base(
      "broken/csr-signature-invalid",
      "A CSR whose signature does not match the key it contains",
      {
        "request.csr": pem("CERTIFICATE REQUEST", broken),
      },
    ),
    objects: { csr: 1 },
    fragments: pemFragments("request.csr", "csr"),
    aliases: { csr: objectId(broken) },
    findings: [{ code: "SIG.CSR_INVALID", ref: "csr" }],
  };
}

function vaultRotation(): CaseSpec {
  const root = issue("root", "Rotation Root", null, true);
  const ca1 = issue("issuing-ca-1", "Rotation Issuing CA 1", root, true);
  const ca2 = issue("issuing-ca-2", "Rotation Issuing CA 2", root, true);
  const leaf = issue("leaf", "rotation.example.test", ca2, false);
  const text = (cert: Cert) => pem("CERTIFICATE", cert.der).trim();
  const response = {
    request_id: "00000000-0000-0000-0000-000000000000",
    lease_id: "",
    lease_duration: 0,
    renewable: false,
    data: {
      ca_chain: [text(ca1), text(root)],
      certificate: text(leaf),
      expiration: 1843430400,
      issuing_ca: text(ca1),
      serial_number: "01:23",
    },
    warnings: null,
  };
  return {
    ...base(
      "broken/vault-rotation",
      "Vault response after a CA rotation: the leaf comes from CA 2, issuing_ca still names CA 1 (synthetic)",
      {
        "response.json": `${JSON.stringify(response, null, 2)}\n`,
      },
    ),
    containers: ["vault-json"],
    objects: { certificate: 3 },
    fragments: [
      {
        ref: "response.json:data.ca_chain[0]",
        type: "certificate",
        role: "ca_chain",
      },
      {
        ref: "response.json:data.ca_chain[1]",
        type: "certificate",
        role: "ca_chain",
      },
      {
        ref: "response.json:data.certificate",
        type: "certificate",
        role: "certificate",
      },
      {
        ref: "response.json:data.issuing_ca",
        type: "certificate",
        role: "issuing_ca",
      },
    ],
    aliases: aliasesOf(root, ca1, leaf),
    paths: [
      ["leaf", "missing"],
      ["issuing-ca-1", "root"],
    ],
    findings: [
      { code: "CHAIN.ISSUER_MISSING", ref: "leaf->missing" },
      { code: "VAULT.ISSUING_CA_NOT_ISSUER", ref: "leaf->issuing-ca-1" },
    ],
  };
}

function keyRollover(): CaseSpec {
  const oldKey = newKey();
  const newKeyObject = newKey();
  const rootName = simpleName(
    [ATTR.O, "PKI Inspector Tests"],
    [ATTR.CN, "Rollover Root"],
  );
  const oldRoot = issue("root-old", "Rollover Root", null, true, {
    key: oldKey,
  });
  const newRoot = issue("root-new", "Rollover Root", null, true, {
    key: newKeyObject,
    notAfter: "410101000000Z",
  });
  // Old root vouches for the new key: self-issued, signed with the old key.
  const link = issue("link", "Rollover Root", oldRoot, true, {
    key: newKeyObject,
    subject: rootName,
  });
  const leaf = issue("leaf", "rollover.example.test", newRoot, false);
  return {
    ...base(
      "broken/key-rollover",
      "Key rollover: the old root signs the new root's key; the leaf is reachable both ways",
      {
        "leaf.pem": bundle(leaf),
        "link.pem": bundle(link),
        "root-old.pem": bundle(oldRoot),
        "root-new.pem": bundle(newRoot),
      },
    ),
    objects: { certificate: 4 },
    fragments: [
      ...certFragments("leaf.pem", 1),
      ...certFragments("link.pem", 1),
      ...certFragments("root-old.pem", 1),
      ...certFragments("root-new.pem", 1),
    ],
    aliases: aliasesOf(oldRoot, newRoot, link, leaf),
    paths: [
      ["leaf", "root-new"],
      ["leaf", "link", "root-old"],
    ],
    preferred: [["leaf", "root-new"]],
    findings: [{ code: "CHAIN.MULTIPLE_PATHS", ref: "leaf" }],
  };
}

function crossSigned(): CaseSpec {
  const rootA = issue("root-a", "Cross Root A", null, true, {
    notAfter: "460101000000Z",
  });
  const rootB = issue("root-b", "Cross Root B", null, true, {
    notAfter: "410101000000Z",
  });
  const key = newKey();
  const intermediate = issue(
    "intermediate",
    "Cross Intermediate",
    rootA,
    true,
    { key },
  );
  const cross = issue("intermediate-cross", "Cross Intermediate", rootB, true, {
    key,
  });
  const leaf = issue("leaf", "cross.example.test", intermediate, false);
  return {
    ...base(
      "algorithms/cross-signed",
      "An intermediate signed by two roots: two paths, the one to the longer-lived root preferred",
      {
        "bundle.pem": bundle(leaf, intermediate, cross, rootA, rootB),
      },
    ),
    objects: { certificate: 5 },
    fragments: certFragments("bundle.pem", 5),
    aliases: aliasesOf(rootA, rootB, intermediate, cross, leaf),
    paths: [
      ["leaf", "intermediate", "root-a"],
      ["leaf", "intermediate-cross", "root-b"],
    ],
    preferred: [["leaf", "intermediate", "root-a"]],
    findings: [{ code: "CHAIN.MULTIPLE_PATHS", ref: "leaf" }],
  };
}

/**
 * Each link is checked with one of the boundary key sizes of S-04-2: the root
 * (RSA 8192) signs itself and the intermediate, the intermediate (RSA 1024)
 * signs the leaf. Browsers that refuse a size report SIG.UNSUPPORTED there.
 */
function rsaSizes(): CaseSpec {
  const rsa = (bits: number): KeyObject =>
    generateKeyPairSync("rsa", { modulusLength: bits }).privateKey;
  const root = issue("root", "RSA Sizes Root 8192", null, true, {
    key: rsa(8192),
  });
  const intermediate = issue(
    "intermediate",
    "RSA Sizes Intermediate 1024",
    root,
    true,
    { key: rsa(1024) },
  );
  const leaf = issue(
    "leaf",
    "rsa-sizes.algorithms.example.test",
    intermediate,
    false,
  );
  return {
    ...base(
      "algorithms/rsa-sizes",
      "RSA keys of 8192 and 1024 bits outside the guaranteed range: every signature verifies in Node",
      { "chain.pem": bundle(leaf, intermediate, root) },
    ),
    objects: { certificate: 3 },
    fragments: certFragments("chain.pem", 3),
    aliases: aliasesOf(root, intermediate, leaf),
    paths: [["leaf", "intermediate", "root"]],
  };
}

/**
 * One intermediate key certified by four roots (S-05-16): four paths, the one
 * to the longest-lived root preferred; the chain shows "Show 1 more path".
 */
function fourPaths(): CaseSpec {
  const letters = ["a", "b", "c", "d"] as const;
  const roots = letters.map((letter, index) =>
    issue(
      `root-${letter}`,
      `Four Paths Root ${letter.toUpperCase()}`,
      null,
      true,
      {
        notAfter: `${String(46 - index)}0101000000Z`,
      },
    ),
  );
  const key = newKey();
  const intermediates = roots.map((root, index) =>
    issue(
      `intermediate-${letters[index] ?? ""}`,
      "Four Paths Intermediate",
      root,
      true,
      { key },
    ),
  );
  const [first] = intermediates;
  if (first === undefined) {
    throw new Error("no intermediate");
  }
  const leaf = issue("leaf", "four-paths.example.test", first, false);
  return {
    ...base(
      "algorithms/four-paths",
      "One intermediate key certified by four roots: four paths, the one to the longest-lived root preferred",
      { "bundle.pem": bundle(leaf, ...intermediates, ...roots) },
    ),
    objects: { certificate: 9 },
    fragments: certFragments("bundle.pem", 9),
    aliases: aliasesOf(...roots, ...intermediates, leaf),
    paths: letters.map((letter) => [
      "leaf",
      `intermediate-${letter}`,
      `root-${letter}`,
    ]),
    preferred: [["leaf", "intermediate-a", "root-a"]],
    findings: [{ code: "CHAIN.MULTIPLE_PATHS", ref: "leaf" }],
  };
}

/**
 * Twelve certificates in one line (S-05-16): the path search stops after ten
 * (MAX_PATH_DEPTH) and ends with `depth-limit`.
 */
function depthLimit(): CaseSpec {
  const root = issue("root", "Depth Root", null, true);
  const cas: Cert[] = [];
  let issuer = root;
  for (let level = 1; level <= 10; level += 1) {
    issuer = issue(
      `ca-${String(level)}`,
      `Depth CA ${String(level)}`,
      issuer,
      true,
    );
    cas.push(issuer);
  }
  const leaf = issue("leaf", "depth.example.test", issuer, false);
  const below = [...cas].reverse();
  const path = [leaf, ...below].slice(0, 10);
  // The two certificates beyond the limit sit in their own file, so the
  // bundle rule (CHAIN.UNRELATED_IN_BUNDLE) does not judge them.
  return {
    ...base(
      "broken/depth-limit",
      "A chain of twelve certificates: the path stops at the depth limit of ten",
      {
        "chain.pem": bundle(leaf, ...below.slice(0, 9)),
        "top.pem": bundle(below[9] ?? root, root),
      },
    ),
    objects: { certificate: 12 },
    fragments: [
      ...certFragments("chain.pem", 10),
      ...certFragments("top.pem", 2),
    ],
    aliases: aliasesOf(root, ...cas, leaf),
    paths: [path.map((cert) => cert.alias)],
  };
}

const SERVER_AUTH = "1.3.6.1.5.5.7.3.1";
const CLIENT_AUTH = "1.3.6.1.5.5.7.3.2";
const eku = (...purposes: readonly string[]): Uint8Array =>
  extension("2.5.29.37", seq(...purposes.map((purpose) => oid(purpose))));
const keyPem = (key: KeyObject): string =>
  key.export({ type: "pkcs8", format: "pem" });
/** What issue() writes for a leaf, so a CSR can ask for the same. */
const leafBasics = (): Uint8Array[] => [
  EXT.basicConstraints(false),
  EXT.keyUsage([KU.digitalSignature]),
];

/**
 * The case of mockup 07 (S-06-10): the CSR asks for three names, an OU and
 * server auth; the CA drops one name and the OU and adds client auth.
 */
function csrMismatch(): CaseSpec {
  const { root, intermediate } = chain("CSR Mismatch");
  const key = newKey();
  const host = "mismatch.example.test";
  const request = csr({
    subject: simpleName(
      [ATTR.O, "PKI Inspector Tests"],
      [ATTR.OU, "Platform"],
      [ATTR.CN, host],
    ),
    spki: spkiOf(key),
    extensions: [
      EXT.sanDns(host, "api-internal.example.test", "mismatch.example.net"),
      ...leafBasics(),
      eku(SERVER_AUTH),
    ],
    signer: signer(key),
  });
  const leaf = issue("leaf", host, intermediate, false, {
    key,
    extensions: [
      EXT.sanDns(host, "api-internal.example.test"),
      eku(SERVER_AUTH, CLIENT_AUTH),
    ],
  });
  return {
    ...base(
      "broken/csr-mismatch",
      "Mockup 07: the CA dropped a requested name and the OU and added client auth",
      {
        "chain.pem": bundle(leaf, intermediate, root),
        "request.csr": pem("CERTIFICATE REQUEST", request),
        "key.pem": keyPem(key),
      },
    ),
    objects: { certificate: 3, csr: 1, privateKey: 1 },
    fragments: [
      ...certFragments("chain.pem", 3),
      ...pemFragments("request.csr", "csr"),
      ...pemFragments("key.pem", "private-key"),
    ],
    aliases: aliasesOf(root, intermediate, leaf),
    paths: [["leaf", "intermediate", "root"]],
    findings: [
      { code: "INPUT.PRIVATE_KEY", ref: "key.pem" },
      { code: "MATCH.SAN_MISSING", ref: "csr->leaf" },
      { code: "MATCH.SUBJECT_CHANGED", ref: "csr->leaf" },
      { code: "MATCH.EXTENSION_CHANGED", ref: "csr->leaf" },
    ],
  };
}

/** Exactly one CSR and one leaf, with different keys (S-06-2 b). */
function csrKeyDiffers(): CaseSpec {
  const { root, intermediate } = chain("CSR Key Differs");
  const host = "key-differs.example.test";
  const leaf = issue("leaf", host, intermediate, false);
  const other = newKey();
  const request = csr({
    subject: simpleName([ATTR.O, "PKI Inspector Tests"], [ATTR.CN, host]),
    spki: spkiOf(other),
    extensions: leafBasics(),
    signer: signer(other),
  });
  return {
    ...base(
      "broken/csr-key-differs",
      "One CSR and one leaf in the inventory, with different keys",
      {
        "chain.pem": bundle(leaf, intermediate, root),
        "request.csr": pem("CERTIFICATE REQUEST", request),
      },
    ),
    objects: { certificate: 3, csr: 1 },
    fragments: [
      ...certFragments("chain.pem", 3),
      ...pemFragments("request.csr", "csr"),
    ],
    aliases: aliasesOf(root, intermediate, leaf),
    paths: [["leaf", "intermediate", "root"]],
    findings: [{ code: "MATCH.CSR_KEY_DIFFERS", ref: "csr->leaf" }],
  };
}

/** A key that belongs to nothing in the inventory (S-06-10). */
function keyUnmatched(): CaseSpec {
  const { root, intermediate } = chain("Key Unmatched");
  const leaf = issue("leaf", "key-unmatched.example.test", intermediate, false);
  return {
    ...base(
      "broken/key-unmatched",
      "A private key next to a chain it does not belong to",
      {
        "chain.pem": bundle(leaf, intermediate, root),
        "key.pem": keyPem(newKey()),
      },
    ),
    objects: { certificate: 3, privateKey: 1 },
    fragments: [
      ...certFragments("chain.pem", 3),
      ...pemFragments("key.pem", "private-key"),
    ],
    aliases: aliasesOf(root, intermediate, leaf),
    paths: [["leaf", "intermediate", "root"]],
    findings: [
      { code: "INPUT.PRIVATE_KEY", ref: "key.pem" },
      { code: "MATCH.KEY_UNMATCHED", ref: "key" },
    ],
  };
}

/**
 * Every kind of name the OpenSSL configuration of "Extract CSR" must carry
 * (S-07-4): a custom attribute, a multi-valued RDN, characters OpenSSL's
 * config parser treats specially, and SANs of every kind.
 */
function namesForCsrConfig(): CaseSpec {
  const { root, intermediate } = chain("CSR Names");
  const host = "names.example.test";
  const subject = name(
    [[ATTR.C, printable("DE")]],
    [[ATTR.O, utf8("PKI Inspector Tests #1; $HOME")]],
    [
      [ATTR.OU, utf8("Ops")],
      [ATTR.L, utf8("Berlin")],
    ],
    [["1.3.6.1.4.1.55555.2", utf8("custom value")]],
    [[ATTR.CN, utf8(host)]],
  );
  const ipv4 = Uint8Array.of(10, 0, 0, 7);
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
    7,
  );
  const san = extension(
    "2.5.29.17",
    seq(
      prim(2, Uint8Array.from(Buffer.from(host, "latin1"))),
      prim(1, Uint8Array.from(Buffer.from("pki@names.example.test", "latin1"))),
      prim(
        6,
        Uint8Array.from(
          Buffer.from("https://names.example.test/a?b=1#c", "latin1"),
        ),
      ),
      prim(7, ipv4),
      prim(7, ipv6),
      prim(8, oid("1.3.6.1.4.1.55555.3").subarray(2)),
      ctx(
        4,
        simpleName(
          [ATTR.O, "PKI Inspector Tests"],
          [ATTR.CN, "Directory Name"],
        ),
      ),
      ctx(
        0,
        oid("1.3.6.1.4.1.311.20.2.3"),
        ctx(0, utf8("user@names.example.test")),
      ),
    ),
  );
  const leaf = issue("leaf", host, intermediate, false, {
    subject,
    extensions: [san],
  });
  return {
    ...base(
      "formats/names-csr-config",
      "Names and SANs of every kind for the OpenSSL configuration of Extract CSR",
      { "chain.pem": bundle(leaf, intermediate, root) },
    ),
    objects: { certificate: 3 },
    fragments: certFragments("chain.pem", 3),
    aliases: aliasesOf(root, intermediate, leaf),
    paths: [["leaf", "intermediate", "root"]],
  };
}

function performance(): CaseSpec {
  const leaves: Cert[] = [];
  const middles: Cert[] = [];
  const tops: Cert[] = [];
  const roots: Cert[] = [];
  const paths: string[][] = [];
  for (let c = 1; c <= 5; c += 1) {
    const root = issue(
      `c${String(c)}-root`,
      `Perf ${String(c)} Root`,
      null,
      true,
    );
    const top = issue(
      `c${String(c)}-ca1`,
      `Perf ${String(c)} CA 1`,
      root,
      true,
    );
    const middle = issue(
      `c${String(c)}-ca2`,
      `Perf ${String(c)} CA 2`,
      top,
      true,
    );
    roots.push(root);
    tops.push(top);
    middles.push(middle);
    for (let n = 1; n <= 7; n += 1) {
      const leaf = issue(
        `c${String(c)}-leaf${String(n)}`,
        `leaf${String(n)}.perf${String(c)}.example.test`,
        middle,
        false,
      );
      leaves.push(leaf);
      paths.push([leaf.alias, middle.alias, top.alias, root.alias]);
    }
  }
  const all = [...leaves, ...middles, ...tops, ...roots];
  return {
    ...base(
      "perf/fifty-certificates",
      "50 certificates in five chains of four levels, for the performance test (S-04-15)",
      {
        "bundle.pem": bundle(...all),
      },
    ),
    objects: { certificate: 50 },
    fragments: certFragments("bundle.pem", 50),
    aliases: aliasesOf(...all),
    paths,
  };
}

const rsaKey = (bits = 2048): KeyObject =>
  generateKeyPairSync("rsa", { modulusLength: bits }).privateKey;
const p384Key = (): KeyObject =>
  generateKeyPairSync("ec", { namedCurve: "P-384" }).privateKey;

/**
 * SHA-1 signatures (S-09-4): the self-signed root is exempt, because clients
 * do not check its signature; the intermediate it signed with SHA-1 is
 * reported; the leaf is signed with SHA-256.
 */
function sha1Signature(): CaseSpec {
  const root = issue("root", "SHA-1 Root", null, true, {
    key: rsaKey(),
    hash: "sha1",
  });
  const intermediate = issue("intermediate", "SHA-1 Intermediate", root, true, {
    key: rsaKey(),
    hash: "sha1",
  });
  const leaf = issue(
    "leaf",
    "sha1.algorithms.example.test",
    intermediate,
    false,
    {
      key: rsaKey(),
    },
  );
  return {
    ...base(
      "algorithms/sha1-signature",
      "SHA-1 signatures: the self-signed root is exempt, the intermediate signed with SHA-1 is reported",
      { "chain.pem": bundle(leaf, intermediate, root) },
    ),
    objects: { certificate: 3 },
    fragments: certFragments("chain.pem", 3),
    aliases: aliasesOf(root, intermediate, leaf),
    paths: [["leaf", "intermediate", "root"]],
    findings: [{ code: "ALG.SIGNATURE_SHA1", ref: "intermediate" }],
  };
}

/**
 * The precautionary checks (S-09-3), switched on: a P-384 chain whose root
 * and intermediate outlive the NIST deadlines, a P-256 leaf next to its key
 * (one finding for both, S-09-9), an Ed25519 leaf and an RSA leaf valid
 * beyond 2035.
 */
function precautionary(): CaseSpec {
  const root = issue("root", "Precautionary Root", null, true, {
    key: p384Key(),
    notAfter: "400101000000Z",
  });
  const intermediate = issue(
    "intermediate",
    "Precautionary Intermediate",
    root,
    true,
    { key: p384Key(), notAfter: "320101000000Z" },
  );
  const leafKey = newKey();
  const leaf = issue(
    "leaf",
    "p256.precautionary.example.test",
    intermediate,
    false,
    {
      key: leafKey,
    },
  );
  const ed25519 = issue(
    "leaf-ed25519",
    "ed25519.precautionary.example.test",
    intermediate,
    false,
    { key: generateKeyPairSync("ed25519").privateKey },
  );
  const rsaLeaf = issue(
    "leaf-rsa",
    "rsa.precautionary.example.test",
    intermediate,
    false,
    {
      key: rsaKey(3072),
      notAfter: "370101000000Z",
    },
  );
  return {
    ...base(
      "algorithms/precautionary",
      "Precautionary checks on: curves under suspicion once per key, and certificates valid beyond the NIST deadlines",
      {
        "chain.pem": bundle(leaf, intermediate, root),
        "leaf.key": keyPem(leafKey),
        "ed25519.pem": bundle(ed25519),
        "rsa.pem": bundle(rsaLeaf),
      },
    ),
    precautionary: true,
    objects: { certificate: 5, privateKey: 1 },
    fragments: [
      ...certFragments("chain.pem", 3),
      ...pemFragments("leaf.key", "private-key"),
      ...certFragments("ed25519.pem", 1),
      ...certFragments("rsa.pem", 1),
    ],
    aliases: aliasesOf(root, intermediate, leaf, ed25519, rsaLeaf),
    paths: [
      ["leaf", "intermediate", "root"],
      ["leaf-ed25519", "intermediate", "root"],
      ["leaf-rsa", "intermediate", "root"],
    ],
    findings: [
      { code: "INPUT.PRIVATE_KEY", ref: "leaf.key" },
      { code: "ALG.KEY_UNDER_SUSPICION", ref: "leaf" },
      { code: "ALG.KEY_UNDER_SUSPICION", ref: "leaf-ed25519" },
      { code: "ALG.QUANTUM_DEADLINE", ref: "root" },
      { code: "ALG.QUANTUM_DEADLINE", ref: "intermediate" },
      { code: "ALG.QUANTUM_DEADLINE", ref: "leaf-rsa" },
    ],
  };
}

/**
 * P-256 at CAs before the first date (S-09-2): checked on 1 February 2027,
 * before Windows removes P-256 roots. Next to the chain, a CSR that requests
 * a CA certificate for a P-256 key.
 */
function p256CaDates(): CaseSpec {
  const { root, intermediate } = chain("P-256 Dates");
  const subCaKey = newKey();
  const subCa = csr({
    subject: simpleName(
      [ATTR.O, "PKI Inspector Tests"],
      [ATTR.CN, "P-256 Dates Sub CA"],
    ),
    spki: spkiOf(subCaKey),
    extensions: [
      EXT.basicConstraints(true),
      EXT.keyUsage([KU.keyCertSign, KU.cRLSign]),
    ],
    signer: signer(subCaKey),
  });
  return {
    ...base(
      "algorithms/p256-ca-dates",
      "P-256 keys at a root, an intermediate and a CSR for a sub-CA, checked before the Windows date",
      {
        "chain.pem": bundle(intermediate, root),
        "sub-ca.csr": pem("CERTIFICATE REQUEST", subCa),
      },
    ),
    validationTime: "2027-02-01T00:00:00Z",
    objects: { certificate: 2, csr: 1 },
    fragments: [
      ...certFragments("chain.pem", 2),
      ...pemFragments("sub-ca.csr", "csr"),
    ],
    aliases: { ...aliasesOf(root, intermediate), "sub-ca": objectId(subCa) },
    paths: [["intermediate", "root"]],
    findings: [{ code: "ALG.CA_KEY_P256_DISTRUST", ref: "sub-ca" }],
  };
}

type MlDsaSet = "ml-dsa-44" | "ml-dsa-65" | "ml-dsa-87";

/** An ML-DSA key from node:crypto, independent of the engine's library. */
const mlDsaKey = (set: MlDsaSet): KeyObject =>
  generateKeyPairSync(set).privateKey;

/**
 * A key in the three PKCS#8 forms of RFC 9881 (S-10-3): node:crypto writes
 * the seed only, OpenSSL rewrites it with the expanded key or both.
 */
function mlDsaKeyForms(key: KeyObject): {
  seed: string;
  expanded: string;
  both: string;
} {
  const seed = keyPem(key);
  const rewrite = (format: string): string =>
    execFileSync(
      "openssl",
      ["pkey", "-provparam", `ml-dsa.output_formats=${format}`],
      { input: seed, encoding: "utf8" },
    );
  return { seed, expanded: rewrite("priv-only"), both: rewrite("seed-priv") };
}

/**
 * One parameter set of ML-DSA (S-10-5): root, intermediate and leaf, a CSR
 * that asks for what the leaf has, and the leaf key in all three forms.
 */
function mlDsa(set: MlDsaSet): CaseSpec {
  const label = set.toUpperCase();
  const root = issue("root", `${label} Root`, null, true, {
    key: mlDsaKey(set),
  });
  const intermediate = issue(
    "intermediate",
    `${label} Intermediate`,
    root,
    true,
    {
      key: mlDsaKey(set),
    },
  );
  const leafKey = mlDsaKey(set);
  const leaf = issue(
    "leaf",
    `${set}.algorithms.example.test`,
    intermediate,
    false,
    {
      key: leafKey,
    },
  );
  const request = csr({
    subject: simpleName(
      [ATTR.O, "PKI Inspector Tests"],
      [ATTR.CN, `${set}.algorithms.example.test`],
    ),
    spki: spkiOf(leafKey),
    extensions: leafBasics(),
    signer: signer(leafKey),
  });
  const forms = mlDsaKeyForms(leafKey);
  return {
    ...base(
      `algorithms/${set}`,
      `${label} (RFC 9881): root, intermediate and leaf, a CSR, the leaf key with seed, expanded key and both`,
      {
        "chain.pem": bundle(leaf, intermediate, root),
        "leaf.csr": pem("CERTIFICATE REQUEST", request),
        "key-seed.pem": forms.seed,
        "key-expanded.pem": forms.expanded,
        "key-both.pem": forms.both,
      },
    ),
    objects: { certificate: 3, csr: 1, privateKey: 1 },
    fragments: [
      ...certFragments("chain.pem", 3),
      ...pemFragments("leaf.csr", "csr"),
      ...pemFragments("key-seed.pem", "private-key"),
      ...pemFragments("key-expanded.pem", "private-key"),
      ...pemFragments("key-both.pem", "private-key"),
    ],
    aliases: { ...aliasesOf(root, intermediate, leaf), csr: objectId(request) },
    paths: [["leaf", "intermediate", "root"]],
    findings: [
      { code: "INPUT.PRIVATE_KEY", ref: "key-seed.pem" },
      { code: "INPUT.PRIVATE_KEY", ref: "key-expanded.pem" },
      { code: "INPUT.PRIVATE_KEY", ref: "key-both.pem" },
    ],
  };
}

/**
 * Mixed chains (S-10-5): an ML-DSA-65 leaf under an ECDSA P-384 root, and an
 * ECDSA P-384 leaf under an ML-DSA-87 root.
 */
function mlDsaMixed(): CaseSpec {
  const ecdsaRoot = issue("root-ecdsa", "Mixed ECDSA Root", null, true, {
    key: p384Key(),
  });
  const mlDsaLeaf = issue(
    "leaf-ml-dsa",
    "ml-dsa.mixed.example.test",
    ecdsaRoot,
    false,
    { key: mlDsaKey("ml-dsa-65") },
  );
  const mlDsaRoot = issue("root-ml-dsa", "Mixed ML-DSA Root", null, true, {
    key: mlDsaKey("ml-dsa-87"),
  });
  const ecdsaLeaf = issue(
    "leaf-ecdsa",
    "ecdsa.mixed.example.test",
    mlDsaRoot,
    false,
    { key: p384Key() },
  );
  return {
    ...base(
      "algorithms/ml-dsa-mixed",
      "Mixed chains: an ML-DSA-65 leaf under an ECDSA P-384 root, an ECDSA P-384 leaf under an ML-DSA-87 root",
      {
        "chain-a.pem": bundle(mlDsaLeaf, ecdsaRoot),
        "chain-b.pem": bundle(ecdsaLeaf, mlDsaRoot),
      },
    ),
    objects: { certificate: 4 },
    fragments: [
      ...certFragments("chain-a.pem", 2),
      ...certFragments("chain-b.pem", 2),
    ],
    aliases: aliasesOf(ecdsaRoot, mlDsaLeaf, mlDsaRoot, ecdsaLeaf),
    paths: [
      ["leaf-ml-dsa", "root-ecdsa"],
      ["leaf-ecdsa", "root-ml-dsa"],
    ],
  };
}

/** An ML-DSA-65 leaf whose signature is broken in its last byte (S-10-5). */
function mlDsaSignatureInvalid(): CaseSpec {
  const root = issue("root", "ML-DSA Broken Root", null, true, {
    key: mlDsaKey("ml-dsa-65"),
  });
  const intermediate = issue(
    "intermediate",
    "ML-DSA Broken Intermediate",
    root,
    true,
    {
      key: mlDsaKey("ml-dsa-65"),
    },
  );
  const leaf = corrupt(
    issue("leaf", "ml-dsa-broken.example.test", intermediate, false, {
      key: mlDsaKey("ml-dsa-65"),
    }),
  );
  return {
    ...base(
      "broken/ml-dsa-signature-invalid",
      "An ML-DSA-65 chain whose leaf signature is broken in its last byte",
      // As broken/signature-invalid: the leaf in a file of its own, so the
      // bundle holds no certificate unrelated to its leaf.
      { "leaf.pem": bundle(leaf), "chain.pem": bundle(intermediate, root) },
    ),
    objects: { certificate: 3 },
    fragments: [
      ...certFragments("leaf.pem", 1),
      ...certFragments("chain.pem", 2),
    ],
    aliases: aliasesOf(root, intermediate, leaf),
    // As broken/signature-invalid: the leaf has no accepted issuer.
    paths: [
      ["leaf", "missing"],
      ["intermediate", "root"],
    ],
    edges: [["leaf", "intermediate"]],
    findings: [{ code: "SIG.INVALID", ref: "leaf->intermediate" }],
  };
}

/**
 * An ML-DSA-44 key "both" whose seed belongs to another key than its
 * expanded key (S-10-3): reported as unreadable and not used.
 */
function mlDsaKeyInconsistent(): CaseSpec {
  const both = (key: KeyObject): Uint8Array =>
    new Uint8Array(
      execFileSync(
        "openssl",
        [
          "pkey",
          "-outform",
          "DER",
          "-provparam",
          "ml-dsa.output_formats=seed-priv",
        ],
        { input: keyPem(key) },
      ),
    );
  const a = both(mlDsaKey("ml-dsa-44"));
  const b = both(mlDsaKey("ml-dsa-44"));
  // PKCS#8 of "both": the 32-byte seed sits at the same offset in each key;
  // copying it from key a into key b breaks the pair.
  const seedOffset = b.length - 2560 - 4 - 32;
  const mixed = b.slice();
  mixed.set(a.subarray(seedOffset, seedOffset + 32), seedOffset);
  return {
    ...base(
      "broken/ml-dsa-key-inconsistent",
      "An ML-DSA-44 private key whose seed and expanded key belong to different keys",
      { "key.pem": pem("PRIVATE KEY", mixed) },
    ),
    objects: {},
    fragments: pemFragments("key.pem", "private-key"),
    findings: [{ code: "INPUT.UNREADABLE", ref: "key.pem:pem[0]" }],
  };
}

for (const spec of [
  signatureInvalid(),
  selfSignatureInvalid(),
  keyIdMismatch(),
  nameMismatch(),
  nameEncoding(),
  order(),
  unrelated(),
  cycle(),
  csrInvalid(),
  vaultRotation(),
  keyRollover(),
  crossSigned(),
  rsaSizes(),
  fourPaths(),
  depthLimit(),
  csrMismatch(),
  csrKeyDiffers(),
  keyUnmatched(),
  namesForCsrConfig(),
  performance(),
  sha1Signature(),
  precautionary(),
  p256CaDates(),
  mlDsa("ml-dsa-44"),
  mlDsa("ml-dsa-65"),
  mlDsa("ml-dsa-87"),
  mlDsaMixed(),
  mlDsaSignatureInvalid(),
  mlDsaKeyInconsistent(),
]) {
  const only = process.argv.slice(2);
  if (only.length === 0 || only.includes(spec.path)) {
    writeCase(spec);
  }
}
