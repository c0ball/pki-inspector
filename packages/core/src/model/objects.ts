// SPDX-License-Identifier: Apache-2.0
import type { FragmentId, ObjectId } from "./ids.ts";

export type ObjectKind = "certificate" | "csr" | "private-key";

export type KeyAlgorithm =
  "rsa" | "ec" | "ed25519" | "ed448" | "dsa" | "ml-dsa" | "unknown";

export type StringType =
  | "PrintableString"
  | "UTF8String"
  | "IA5String"
  | "TeletexString"
  | "BMPString"
  | "UniversalString"
  | "VisibleString"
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
  /** Curve name (P-256, P-384, P-521, brainpoolP256r1 …) or its OID. */
  readonly ec?: { readonly curve: string };
  /** RSASSA-PSS restrictions from an id-RSASSA-PSS key, if any. */
  readonly pss?: AlgorithmInfo["pss"];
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
  /**
   * Hex of the value's encoding, for types without a short name: RFC 4514
   * (2.4) writes them as `1.2.3=#0C05…` in the display form.
   */
  readonly encoded?: string;
}

export interface NameInfo {
  readonly der: Uint8Array;
  /** RFC 4514 display form (most specific RDN first). */
  readonly display: string;
  /**
   * Comparison form after RFC 5280, 7.1 (S-04-3): per attribute the type and
   * the value after NFKC, lower case and collapsed spaces, regardless of the
   * string type; multi-valued RDNs as sorted sets.
   */
  readonly normalized: string;
  /** RDNs in encoding order (country first, as in the DER). */
  readonly rdns: readonly (readonly RelativeDistinguishedNameValue[])[];
}

export interface GeneralName {
  readonly type:
    | "dns"
    | "ip"
    | "email"
    | "uri"
    | "directory"
    | "registered-id"
    | "other-name"
    | "other";
  /**
   * Display value: the name itself, an IP address (with /prefix inside name
   * constraints), an RFC 4514 name, an OID, or `<oid>: <value>` for otherName.
   */
  readonly value: string;
}

export type KeyUsageBit =
  | "digitalSignature"
  | "contentCommitment"
  | "keyEncipherment"
  | "dataEncipherment"
  | "keyAgreement"
  | "keyCertSign"
  | "cRLSign"
  | "encipherOnly"
  | "decipherOnly";

export interface DistributionPoint {
  readonly fullName: readonly GeneralName[];
  /** nameRelativeToCRLIssuer in RFC 4514 form. */
  readonly relativeName?: string;
  readonly reasons?: readonly string[];
  readonly crlIssuer: readonly GeneralName[];
}

export interface AccessDescription {
  /** OID of the access method, e.g. id-ad-ocsp or id-ad-caIssuers. */
  readonly method: string;
  readonly location: GeneralName;
}

export interface SignedCertificateTimestamp {
  readonly version: number;
  readonly logId: string;
  /** ISO 8601. */
  readonly timestamp: string;
}

/** Typed value of a known extension (S-03-13). */
export type ParsedExtension =
  | {
      readonly kind: "basicConstraints";
      readonly ca: boolean;
      readonly pathLen: number | null;
    }
  | { readonly kind: "keyUsage"; readonly usages: readonly KeyUsageBit[] }
  | { readonly kind: "extKeyUsage"; readonly purposes: readonly string[] }
  | { readonly kind: "subjectAltName"; readonly names: readonly GeneralName[] }
  | { readonly kind: "issuerAltName"; readonly names: readonly GeneralName[] }
  | { readonly kind: "subjectKeyIdentifier"; readonly keyId: string }
  | {
      readonly kind: "authorityKeyIdentifier";
      readonly keyId: string | null;
      readonly issuer: readonly GeneralName[];
      readonly serial: string | null;
    }
  | {
      readonly kind: "certificatePolicies";
      readonly policies: readonly {
        readonly oid: string;
        readonly cps: readonly string[];
        readonly notices: readonly string[];
      }[];
    }
  | {
      readonly kind: "policyMappings";
      readonly mappings: readonly {
        readonly issuerDomain: string;
        readonly subjectDomain: string;
      }[];
    }
  | {
      readonly kind: "policyConstraints";
      readonly requireExplicitPolicy: number | null;
      readonly inhibitPolicyMapping: number | null;
    }
  | { readonly kind: "inhibitAnyPolicy"; readonly skipCerts: number }
  | {
      readonly kind: "nameConstraints";
      readonly permitted: readonly GeneralName[];
      readonly excluded: readonly GeneralName[];
    }
  | {
      readonly kind: "crlDistributionPoints" | "freshestCrl";
      readonly points: readonly DistributionPoint[];
    }
  | {
      readonly kind: "authorityInfoAccess" | "subjectInfoAccess";
      readonly descriptions: readonly AccessDescription[];
    }
  | {
      readonly kind: "subjectDirectoryAttributes";
      readonly attributes: readonly string[];
    }
  | {
      readonly kind: "sctList";
      readonly timestamps: readonly SignedCertificateTimestamp[];
    }
  | { readonly kind: "precertPoison" };

export type ExtensionError = "der-invalid" | "structure-invalid";

export interface ExtensionInfo {
  readonly oid: string;
  readonly critical: boolean;
  /** Content of extnValue. */
  readonly der: Uint8Array;
  /** `null` for unknown extensions and for unreadable ones (then `error` is set). */
  readonly parsed: ParsedExtension | null;
  readonly error?: ExtensionError;
}

export type ParseIssue =
  | {
      readonly kind: "extension-unreadable";
      readonly oid: string;
      readonly reason: ExtensionError;
    }
  | { readonly kind: "attribute-unreadable"; readonly oid: string };

/** Bytes `[start, end)` within an object's DER. */
export interface ByteRange {
  readonly start: number;
  readonly end: number;
}

/** Where the signed data, the signature and the public key sit in the DER. */
export interface SignedParts {
  readonly tbs: ByteRange;
  /** Signature bits, without the unused-bits byte of the BIT STRING. */
  readonly signature: ByteRange;
  /** The object's own SubjectPublicKeyInfo. */
  readonly spki: ByteRange;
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
  readonly signed: SignedParts;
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
  readonly signed: SignedParts;
  readonly version: number;
  readonly subject: NameInfo;
  readonly publicKey: PublicKeyInfo;
  readonly signatureAlgorithm: AlgorithmInfo;
  readonly requestedExtensions: readonly ExtensionInfo[];
  /** `masked` attributes such as challengePassword are reported, never shown. */
  readonly attributes: readonly {
    readonly oid: string;
    /** Display value of string attributes; never set for masked ones. */
    readonly value?: string;
    readonly masked?: true;
  }[];
  readonly summary: {
    /** Requested Basic Constraints; `null` when the CSR does not request them. */
    readonly isCA: boolean | null;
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
  /**
   * `embedded`: the key contains its public half; `derived`: computed from the
   * private key (S-03-3); `probe-only`: neither, only a signature probe can
   * match it; `unavailable`: the key is encrypted.
   */
  readonly publicKeySource:
    "embedded" | "derived" | "probe-only" | "unavailable";
  /** Whether the worker imported it as a non-extractable CryptoKey; `null` if not tried. */
  readonly importable: boolean | null;
}

/**
 * A certificate or CSR whose DER is valid but whose structure the parser
 * cannot read (S-03-11). It stays in the inventory with the reason.
 */
export interface UnreadableObject extends ObjectBase {
  readonly kind: "certificate" | "csr";
  readonly parseError: {
    readonly reason: ExtensionError;
    readonly detail: string;
  };
}

export type PkiObject = CertificateObject | CsrObject | PrivateKeyObject;

/** Objects of the inventory: parsed ones and those that could not be read. */
export type InventoryObject = PkiObject | UnreadableObject;
