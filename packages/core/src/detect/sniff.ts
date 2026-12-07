// SPDX-License-Identifier: Apache-2.0
/**
 * Determines what a DER structure is from its outer shape (architecture 2.1,
 * step 5). Content decides, never the PEM label. Only the top one or two
 * levels are inspected; reading the fields is the parser's job (S3).
 */
import {
  type DerLimits,
  type DerNode,
  UNIVERSAL,
  defaultDerLimits,
  isContext,
  isUniversal,
  readNode,
  readOid,
  readSmallInteger,
} from "./der.ts";

export type PrivateKeyFormat = "pkcs1" | "pkcs8" | "sec1" | "pkcs8-encrypted";

export type DerType =
  | { readonly kind: "certificate" }
  | { readonly kind: "csr" }
  | { readonly kind: "crl" }
  | { readonly kind: "private-key"; readonly format: PrivateKeyFormat }
  | { readonly kind: "public-key" }
  | { readonly kind: "pkcs7"; readonly contentType: string }
  | { readonly kind: "pkcs12" }
  | { readonly kind: "unknown" };

export interface DerIdentification {
  readonly type: DerType;
  readonly root: DerNode;
  /** Bytes after the first complete structure, e.g. OpenSSL trust data. */
  readonly trailing: number;
}

export const OID = {
  rsaEncryption: "1.2.840.113549.1.1.1",
  ecPublicKey: "1.2.840.10045.2.1",
  ed25519: "1.3.101.112",
  ed448: "1.3.101.113",
  pkcs7Data: "1.2.840.113549.1.7.1",
  pkcs7SignedData: "1.2.840.113549.1.7.2",
  pbes2: "1.2.840.113549.1.5.13",
} as const;

const isSequence = (node: DerNode | undefined): node is DerNode =>
  isUniversal(node, UNIVERSAL.SEQUENCE) && node.constructed;

const isTime = (node: DerNode | undefined): boolean =>
  isUniversal(node, UNIVERSAL.UTC_TIME) ||
  isUniversal(node, UNIVERSAL.GENERALIZED_TIME);

const isBitString = (node: DerNode | undefined): boolean =>
  isUniversal(node, UNIVERSAL.BIT_STRING);

const isOctetString = (node: DerNode | undefined): boolean =>
  isUniversal(node, UNIVERSAL.OCTET_STRING);

const isInteger = (node: DerNode | undefined): boolean =>
  isUniversal(node, UNIVERSAL.INTEGER) && !node.constructed;

/** AlgorithmIdentifier: SEQUENCE { OID, parameters OPTIONAL }. */
function algorithmOid(
  bytes: Uint8Array,
  node: DerNode | undefined,
): string | null {
  if (!isSequence(node)) {
    return null;
  }
  const [oid] = node.children;
  return oid === undefined ? null : readOid(bytes, oid);
}

/** SIGNED{...}: SEQUENCE { tbs SEQUENCE, AlgorithmIdentifier, BIT STRING }. */
function signedParts(bytes: Uint8Array, root: DerNode): DerNode | null {
  const [tbs, algorithm, signature, ...rest] = root.children;
  if (
    rest.length === 0 &&
    isSequence(tbs) &&
    algorithmOid(bytes, algorithm) !== null &&
    isBitString(signature)
  ) {
    return tbs;
  }
  return null;
}

function classifySigned(bytes: Uint8Array, tbs: DerNode): DerType | null {
  const fields = tbs.children;
  // Certificate: [0] version?, serial, signature, issuer, validity, subject, spki, …
  const certFields = isContext(fields[0], 0) ? fields.slice(1) : fields;
  const [serial, sigAlg, issuer, validity, subject, spki] = certFields;
  if (
    isInteger(serial) &&
    algorithmOid(bytes, sigAlg) !== null &&
    isSequence(issuer) &&
    isSequence(validity) &&
    validity.children.length === 2 &&
    validity.children.every(isTime) &&
    isSequence(subject) &&
    isSequence(spki)
  ) {
    return { kind: "certificate" };
  }
  // CRL: version?, signature, issuer, thisUpdate, nextUpdate?, …
  const crlFields = isInteger(fields[0]) ? fields.slice(1) : fields;
  const [crlAlg, crlIssuer, thisUpdate] = crlFields;
  if (
    algorithmOid(bytes, crlAlg) !== null &&
    isSequence(crlIssuer) &&
    isTime(thisUpdate)
  ) {
    return { kind: "crl" };
  }
  // CSR: version 0, subject, spki, [0] attributes
  const [version, csrSubject, csrSpki, attributes] = fields;
  if (
    version !== undefined &&
    readSmallInteger(bytes, version) === 0 &&
    isSequence(csrSubject) &&
    isSequence(csrSpki) &&
    isContext(attributes, 0)
  ) {
    return { kind: "csr" };
  }
  return null;
}

function classifyKey(bytes: Uint8Array, root: DerNode): DerType | null {
  const fields = root.children;
  const [first, second, third] = fields;

  // EncryptedPrivateKeyInfo: SEQUENCE { AlgorithmIdentifier, OCTET STRING }
  if (
    fields.length === 2 &&
    algorithmOid(bytes, first) !== null &&
    isOctetString(second)
  ) {
    return { kind: "private-key", format: "pkcs8-encrypted" };
  }

  // SubjectPublicKeyInfo: SEQUENCE { AlgorithmIdentifier, BIT STRING }
  if (
    fields.length === 2 &&
    algorithmOid(bytes, first) !== null &&
    isBitString(second)
  ) {
    return { kind: "public-key" };
  }

  const version = first === undefined ? null : readSmallInteger(bytes, first);

  // PrivateKeyInfo / OneAsymmetricKey: version 0|1, algorithm, OCTET STRING, …
  if (
    (version === 0 || version === 1) &&
    algorithmOid(bytes, second) !== null &&
    isOctetString(third)
  ) {
    return { kind: "private-key", format: "pkcs8" };
  }

  // ECPrivateKey (SEC1): version 1, OCTET STRING, [0] params?, [1] key?
  if (
    version === 1 &&
    isOctetString(second) &&
    fields.slice(2).every((node) => isContext(node, 0) || isContext(node, 1))
  ) {
    return { kind: "private-key", format: "sec1" };
  }

  // RSAPrivateKey (PKCS#1): version 0|1 and eight INTEGERs, maybe more.
  if (
    (version === 0 || version === 1) &&
    fields.length >= 9 &&
    fields.slice(0, 9).every(isInteger)
  ) {
    return { kind: "private-key", format: "pkcs1" };
  }

  // RSAPublicKey (PKCS#1): SEQUENCE { modulus, publicExponent }
  if (fields.length === 2 && fields.every(isInteger)) {
    return { kind: "public-key" };
  }
  return null;
}

function classifyContainer(bytes: Uint8Array, root: DerNode): DerType | null {
  const [first, second, third] = root.children;
  // ContentInfo: SEQUENCE { contentType OID, [0] EXPLICIT content OPTIONAL }
  const contentType = first === undefined ? null : readOid(bytes, first);
  if (
    contentType?.startsWith("1.2.840.113549.1.7.") === true &&
    (second === undefined || isContext(second, 0)) &&
    root.children.length <= 2
  ) {
    return { kind: "pkcs7", contentType };
  }
  // PFX (PKCS#12): SEQUENCE { version 3, authSafe ContentInfo, macData? }
  if (
    first !== undefined &&
    readSmallInteger(bytes, first) === 3 &&
    isSequence(second) &&
    (third === undefined || isSequence(third))
  ) {
    return { kind: "pkcs12" };
  }
  return null;
}

/**
 * Reads the first structure in `bytes` and says what it is. Throws DerError
 * (truncated, invalid, too deep) when the bytes are not DER at all.
 */
export function identifyDer(
  bytes: Uint8Array,
  limits: DerLimits = defaultDerLimits,
): DerIdentification {
  const root = readNode(bytes, 0, limits);
  const trailing = bytes.length - root.end;
  const result = (type: DerType): DerIdentification => ({
    type,
    root,
    trailing,
  });
  if (!isSequence(root)) {
    return result({ kind: "unknown" });
  }
  const tbs = signedParts(bytes, root);
  if (tbs !== null) {
    const signed = classifySigned(bytes, tbs);
    if (signed !== null) {
      return result(signed);
    }
  }
  return result(
    classifyContainer(bytes, root) ??
      classifyKey(bytes, root) ?? { kind: "unknown" },
  );
}
