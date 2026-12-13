// SPDX-License-Identifier: Apache-2.0
/**
 * Certificates (RFC 5280, 4.1) and CSRs (RFC 2986), read with the strict DER
 * reader in two stages (E3, S-03-2): the DER tree with positions, then the
 * typed structure. A broken extension leaves the rest readable; a broken
 * structure makes the object unreadable with a reason (S-03-11).
 */
import {
  DerError,
  type DerNode,
  UNIVERSAL,
  encoding,
  isContext,
  isUniversal,
  readNode,
} from "../detect/der.ts";
import type {
  CertificateObject,
  CsrObject,
  ExtensionInfo,
  GeneralName,
  ParseIssue,
  SignedParts,
} from "../model/objects.ts";
import {
  type Digest,
  parseAlgorithm,
  parseSpki,
  publicKeyInfo,
} from "./algorithm.ts";
import { parseExtension } from "./extensions.ts";
import {
  ParseError,
  type ParseErrorReason,
  bitString,
  directoryString,
  expect,
  integer,
  isDer,
  oid,
  sequence,
  smallInteger,
  time,
} from "./fields.ts";
import { parseName } from "./name.ts";

type Parsed<T> = Omit<T, "id" | "occurrences">;

export type ParseResult<T> =
  | { readonly ok: true; readonly object: Parsed<T> }
  | {
      readonly ok: false;
      readonly reason: ParseErrorReason;
      readonly detail: string;
    };

const CHALLENGE_PASSWORD = "1.2.840.113549.1.9.7";
const EXTENSION_REQUESTS = new Set([
  "1.2.840.113549.1.9.14",
  "1.3.6.1.4.1.311.2.1.14",
]);

function issuesOf(extensions: readonly ExtensionInfo[]): ParseIssue[] {
  return extensions.flatMap((extension): ParseIssue[] =>
    extension.error === undefined
      ? []
      : [
          {
            kind: "extension-unreadable",
            oid: extension.oid,
            reason: extension.error,
          },
        ],
  );
}

function summaryOf(extensions: readonly ExtensionInfo[]) {
  let isCA: boolean | null = null;
  let pathLen: number | null = null;
  let keyUsage: string[] | null = null;
  let extKeyUsage: string[] | null = null;
  let subjectAltNames: GeneralName[] = [];
  let ski: string | null = null;
  let aki: CertificateObject["summary"]["aki"] = null;
  let aiaCaIssuers: string[] = [];
  for (const { parsed } of extensions) {
    switch (parsed?.kind) {
      case "basicConstraints":
        isCA = parsed.ca;
        pathLen = parsed.pathLen;
        break;
      case "keyUsage":
        keyUsage = [...parsed.usages];
        break;
      case "extKeyUsage":
        extKeyUsage = [...parsed.purposes];
        break;
      case "subjectAltName":
        subjectAltNames = [...parsed.names];
        break;
      case "subjectKeyIdentifier":
        ski = parsed.keyId;
        break;
      case "authorityKeyIdentifier":
        aki = {
          keyId: parsed.keyId,
          ...(parsed.issuer.length > 0 ? { issuer: parsed.issuer } : {}),
          ...(parsed.serial === null ? {} : { serial: parsed.serial }),
        };
        break;
      case "authorityInfoAccess":
        aiaCaIssuers = parsed.descriptions
          .filter(
            (description) =>
              description.method === "1.3.6.1.5.5.7.48.2" &&
              description.location.type === "uri",
          )
          .map((description) => description.location.value);
        break;
      default:
        break;
    }
  }
  return {
    isCA,
    pathLen,
    keyUsage,
    extKeyUsage,
    subjectAltNames,
    ski,
    aki,
    aiaCaIssuers,
  };
}

function root(der: Uint8Array): DerNode {
  const node = readNode(der);
  if (node.end !== der.length || !isDer(der, node)) {
    throw new ParseError("der-invalid", "Not a single value in DER");
  }
  return node;
}

function signedParts(
  tbs: DerNode | undefined,
  signature: DerNode | undefined,
  spki: DerNode | undefined,
): SignedParts {
  const node = (value: DerNode | undefined, what: string): DerNode => {
    expect(value !== undefined, what);
    return value;
  };
  const sig = node(signature, "signature");
  return {
    tbs: {
      start: node(tbs, "signed data").start,
      end: node(tbs, "signed data").end,
    },
    signature: { start: sig.contentStart + 1, end: sig.contentEnd },
    spki: {
      start: node(spki, "public key").start,
      end: node(spki, "public key").end,
    },
  };
}

function equalBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, index) => byte === b[index]);
}

async function readCertificate(
  der: Uint8Array,
  digest: Digest,
): Promise<Parsed<CertificateObject>> {
  const [tbs, outerAlgorithm, signature] = sequence(root(der), "Certificate");
  bitString(der, signature, "Certificate: signature");
  let fields = sequence(tbs, "TBSCertificate");
  let version = 1;
  const first = fields[0];
  if (isContext(first, 0)) {
    version =
      smallInteger(der, first.children[0], "TBSCertificate: version") + 1;
    fields = fields.slice(1);
  }
  const [
    serialNode,
    algorithmNode,
    issuerNode,
    validityNode,
    subjectNode,
    spkiNode,
    ...rest
  ] = fields;
  const serial = integer(der, serialNode, "TBSCertificate: serialNumber");
  const signatureAlgorithm = parseAlgorithm(
    der,
    algorithmNode,
    "TBSCertificate: signature",
  );
  const outer = parseAlgorithm(
    der,
    outerAlgorithm,
    "Certificate: signatureAlgorithm",
  );
  expect(
    outer.oid === signatureAlgorithm.oid,
    "signatureAlgorithm differs from the TBS signature",
  );
  const issuer = parseName(der, issuerNode, "TBSCertificate: issuer");
  const [notBeforeNode, notAfterNode] = sequence(
    validityNode,
    "TBSCertificate: validity",
  );
  const validity = {
    notBefore: time(der, notBeforeNode, "Validity: notBefore"),
    notAfter: time(der, notAfterNode, "Validity: notAfter"),
  };
  const subject = parseName(der, subjectNode, "TBSCertificate: subject");
  const publicKey = await publicKeyInfo(parseSpki(der, spkiNode), digest);
  const extensionsNode = rest.find((node) => isContext(node, 3));
  const extensions =
    extensionsNode === undefined
      ? []
      : sequence(extensionsNode.children[0], "TBSCertificate: extensions").map(
          (node) => parseExtension(der, node),
        );
  return {
    kind: "certificate",
    signed: signedParts(tbs, signature, spkiNode),
    der: der.slice(),
    parseIssues: issuesOf(extensions),
    version,
    serial: { hex: serial.hex, decimal: serial.decimal },
    signatureAlgorithm,
    issuer,
    subject,
    validity,
    publicKey,
    extensions,
    fingerprints: {
      sha1: await digest("SHA-1", der),
      sha256: await digest("SHA-256", der),
    },
    summary: {
      ...summaryOf(extensions),
      selfIssued: equalBytes(issuer.der, subject.der),
    },
  };
}

async function readCsr(
  der: Uint8Array,
  digest: Digest,
): Promise<Parsed<CsrObject>> {
  const [info, algorithmNode, signature] = sequence(
    root(der),
    "CertificationRequest",
  );
  bitString(der, signature, "CertificationRequest: signature");
  const [versionNode, subjectNode, spkiNode, attributesNode] = sequence(
    info,
    "CertificationRequestInfo",
  );
  const version =
    smallInteger(der, versionNode, "CertificationRequestInfo: version") + 1;
  const subject = parseName(
    der,
    subjectNode,
    "CertificationRequestInfo: subject",
  );
  const publicKey = await publicKeyInfo(parseSpki(der, spkiNode), digest);
  const signatureAlgorithm = parseAlgorithm(
    der,
    algorithmNode,
    "CertificationRequest: signatureAlgorithm",
  );
  expect(
    attributesNode === undefined || isContext(attributesNode, 0),
    "CertificationRequestInfo: attributes",
  );
  const attributes: CsrObject["attributes"][number][] = [];
  const parseIssues: ParseIssue[] = [];
  let requestedExtensions: ExtensionInfo[] = [];
  for (const attribute of attributesNode?.children ?? []) {
    const [typeNode, valuesNode] = sequence(attribute, "Attribute");
    const type = oid(der, typeNode, "Attribute: type");
    if (EXTENSION_REQUESTS.has(type)) {
      const [extensionsNode] = sequence(
        valuesNode,
        "extensionRequest",
        UNIVERSAL.SET,
      );
      requestedExtensions = sequence(extensionsNode, "Extensions").map((node) =>
        parseExtension(der, node),
      );
      continue;
    }
    if (type === CHALLENGE_PASSWORD) {
      attributes.push({ oid: type, masked: true });
      continue;
    }
    const value = isUniversal(valuesNode, UNIVERSAL.SET)
      ? valuesNode.children[0]
      : undefined;
    const text = value === undefined ? null : directoryString(der, value);
    if (text === null) {
      parseIssues.push({ kind: "attribute-unreadable", oid: type });
      attributes.push({ oid: type });
    } else {
      attributes.push({ oid: type, value: text.value });
    }
  }
  const summary = summaryOf(requestedExtensions);
  return {
    kind: "csr",
    signed: signedParts(info, signature, spkiNode),
    der: der.slice(),
    parseIssues: [...issuesOf(requestedExtensions), ...parseIssues],
    version,
    subject,
    publicKey,
    signatureAlgorithm,
    requestedExtensions,
    attributes,
    summary: {
      isCA: summary.isCA,
      subjectAltNames: summary.subjectAltNames,
      keyUsage: summary.keyUsage,
      extKeyUsage: summary.extKeyUsage,
    },
  };
}

async function guarded<T>(
  read: () => Promise<Parsed<T>>,
): Promise<ParseResult<T>> {
  try {
    return { ok: true, object: await read() };
  } catch (error) {
    if (error instanceof ParseError) {
      return { ok: false, reason: error.reason, detail: error.message };
    }
    if (error instanceof DerError) {
      return { ok: false, reason: "der-invalid", detail: error.message };
    }
    throw error;
  }
}

export function parseCertificate(
  der: Uint8Array,
  digest: Digest,
): Promise<ParseResult<CertificateObject>> {
  return guarded(() => readCertificate(der, digest));
}

export function parseCsr(
  der: Uint8Array,
  digest: Digest,
): Promise<ParseResult<CsrObject>> {
  return guarded(() => readCsr(der, digest));
}

/** The whole encoding of a node; re-exported for the key parser. */
export { encoding };
