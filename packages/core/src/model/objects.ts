// SPDX-License-Identifier: Apache-2.0
import type { FragmentId, ObjectId } from "./ids.ts";

export type ObjectKind = "certificate" | "csr" | "private-key";

export type KeyAlgorithm =
  "rsa" | "ec" | "ed25519" | "ed448" | "ml-dsa" | "unknown";

export type StringType =
  | "PrintableString"
  | "UTF8String"
  | "IA5String"
  | "TeletexString"
  | "BMPString"
  | "other";

export interface AlgorithmInfo {
  readonly oid: string;
  readonly name?: string;
  readonly hash?: string;
  /** RSASSA-PSS parameters, if present. */
  readonly pss?: {
    readonly hash: string;
    readonly mgfHash: string;
    readonly saltLength: number;
  };
}

export interface PublicKeyInfo {
  readonly algorithm: KeyAlgorithm;
  readonly oid: string;
  readonly rsa?: { readonly bits: number; readonly exponent: string };
  readonly ec?: { readonly curve: string };
  /** SHA-256 of the SubjectPublicKeyInfo: the key's identity across objects. */
  readonly spkiSha256: string;
  /** SHA-1 of the subjectPublicKey bit string (RFC 5280, 4.2.1.2, method 1). */
  readonly keyIdSha1: string;
}

export interface RelativeDistinguishedNameValue {
  readonly type: string;
  readonly shortName?: string;
  readonly value: string;
  readonly stringType: StringType;
}

export interface NameInfo {
  readonly der: Uint8Array;
  /** RFC 4514 display form. */
  readonly display: string;
  /** Comparison form following RFC 5280, 7.1. */
  readonly normalized: string;
  readonly rdns: readonly (readonly RelativeDistinguishedNameValue[])[];
}

export interface GeneralName {
  readonly type: "dns" | "ip" | "email" | "uri" | "directory" | "other";
  readonly value: string;
}

/** Typed value of a known extension. Concrete variants are added with the parser. */
export interface ParsedExtension {
  readonly kind: string;
  readonly value: unknown;
}

export interface ExtensionInfo {
  readonly oid: string;
  readonly critical: boolean;
  readonly der: Uint8Array;
  readonly parsed: ParsedExtension | null;
  readonly error?: string;
}

export interface ParseIssue {
  readonly kind: "extension-unreadable" | "partial-parse";
  readonly detail: string;
}

interface ObjectBase {
  readonly id: ObjectId;
  readonly kind: ObjectKind;
  /** DER encoding. Empty for private keys: their bytes stay in the key vault. */
  readonly der: Uint8Array;
  readonly occurrences: readonly FragmentId[];
  readonly parseIssues: readonly ParseIssue[];
}

export interface CertificateObject extends ObjectBase {
  readonly kind: "certificate";
  readonly version: number;
  readonly serial: { readonly hex: string; readonly decimal: string };
  readonly signatureAlgorithm: AlgorithmInfo;
  readonly issuer: NameInfo;
  readonly subject: NameInfo;
  /** ISO 8601 timestamps. */
  readonly validity: { readonly notBefore: string; readonly notAfter: string };
  readonly publicKey: PublicKeyInfo;
  readonly extensions: readonly ExtensionInfo[];
  readonly fingerprints: { readonly sha1: string; readonly sha256: string };
  readonly summary: {
    /** `null` when Basic Constraints is missing. */
    readonly isCA: boolean | null;
    readonly pathLen: number | null;
    readonly keyUsage: readonly string[] | null;
    readonly extKeyUsage: readonly string[] | null;
    readonly subjectAltNames: readonly GeneralName[];
    readonly ski: string | null;
    readonly aki: {
      readonly keyId: string | null;
      readonly issuer?: readonly GeneralName[];
      readonly serial?: string;
    } | null;
    readonly aiaCaIssuers: readonly string[];
    /** Issuer equals subject by name; says nothing about the signature. */
    readonly selfIssued: boolean;
  };
}

export interface CsrObject extends ObjectBase {
  readonly kind: "csr";
  readonly subject: NameInfo;
  readonly publicKey: PublicKeyInfo;
  readonly signatureAlgorithm: AlgorithmInfo;
  readonly requestedExtensions: readonly ExtensionInfo[];
  /** `masked` attributes such as challengePassword are reported, never shown. */
  readonly attributes: readonly {
    readonly oid: string;
    readonly name?: string;
    readonly masked?: true;
  }[];
  readonly summary: {
    readonly subjectAltNames: readonly GeneralName[];
    readonly keyUsage: readonly string[] | null;
    readonly extKeyUsage: readonly string[] | null;
  };
}

/** Public view of a private key. The secret bytes never leave the worker. */
export interface PrivateKeyObject extends ObjectBase {
  readonly kind: "private-key";
  readonly format:
    "pkcs1" | "pkcs8" | "sec1" | "pkcs8-encrypted" | "pem-encrypted";
  readonly algorithm: KeyAlgorithm;
  readonly params: { readonly bits?: number; readonly curve?: string };
  readonly publicKey: PublicKeyInfo | null;
  readonly publicKeySource: "embedded" | "probe-only" | "unavailable";
}

/**
 * A certificate or CSR that detection found and identified by the SHA-256 of
 * its DER, but whose fields the parser has not read yet (sprint 2; the parser
 * follows in sprint 3).
 */
export interface UnparsedObject extends ObjectBase {
  readonly kind: "certificate" | "csr";
  readonly parsed: false;
}

export type PkiObject = CertificateObject | CsrObject | PrivateKeyObject;

/** Objects of the inventory: parsed ones and, until S3, unparsed ones. */
export type InventoryObject = PkiObject | UnparsedObject;
