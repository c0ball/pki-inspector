// SPDX-License-Identifier: Apache-2.0
/**
 * AlgorithmIdentifier and SubjectPublicKeyInfo (RFC 5280, 4.1.1.2 and
 * 4.1.2.7; RFC 4055 for RSASSA-PSS; RFC 8410 for Ed25519 and Ed448).
 */
import { mlDsaParameters } from "../crypto/mldsaParameters.ts";
import {
  type DerNode,
  UNIVERSAL,
  content,
  encoding,
  isUniversal,
  readNode,
} from "../detect/der.ts";
import type {
  AlgorithmInfo,
  KeyAlgorithm,
  PublicKeyInfo,
} from "../model/objects.ts";
import { oidEntry, oidName } from "../oid/oids.ts";
import {
  bitString,
  expect,
  hasTag,
  integer,
  need,
  oid,
  sequence,
  smallInteger,
} from "./fields.ts";

/** Computes a lowercase hex digest; the engine passes WebCrypto in. */
export type Digest = (
  algorithm: "SHA-1" | "SHA-256",
  bytes: Uint8Array,
) => Promise<string>;

export const OIDS = {
  rsaEncryption: "1.2.840.113549.1.1.1",
  rsassaPss: "1.2.840.113549.1.1.10",
  mgf1: "1.2.840.113549.1.1.8",
  ecPublicKey: "1.2.840.10045.2.1",
  ed25519: "1.3.101.112",
  ed448: "1.3.101.113",
  dsa: "1.2.840.10040.4.1",
  sha1: "1.3.14.3.2.26",
} as const;

const signatureHashes: Readonly<Record<string, string>> = {
  // md5WithRSAEncryption: never verified, named for ALG.SIGNATURE_SHA1.
  "1.2.840.113549.1.1.4": "MD5",
  "1.2.840.113549.1.1.5": "SHA-1",
  "1.2.840.113549.1.1.11": "SHA-256",
  "1.2.840.113549.1.1.12": "SHA-384",
  "1.2.840.113549.1.1.13": "SHA-512",
  "1.2.840.10045.4.1": "SHA-1",
  "1.2.840.10045.4.3.2": "SHA-256",
  "1.2.840.10045.4.3.3": "SHA-384",
  "1.2.840.10045.4.3.4": "SHA-512",
  "1.2.840.10040.4.3": "SHA-1",
  "2.16.840.1.101.3.4.3.2": "SHA-256",
};

function hashOf(
  bytes: Uint8Array,
  node: DerNode | undefined,
  what: string,
): string {
  const [hashOid] = sequence(node, what);
  return oidName(oid(bytes, hashOid, what));
}

function pssParams(
  bytes: Uint8Array,
  node: DerNode | undefined,
): NonNullable<AlgorithmInfo["pss"]> {
  if (node === undefined || isUniversal(node, UNIVERSAL.NULL)) {
    return { hash: "SHA-1", mgfHash: "SHA-1", saltLength: 20 };
  }
  const fields = sequence(node, "RSASSA-PSS-params");
  let hash = "SHA-1";
  let mgfHash = "SHA-1";
  let saltLength = 20;
  for (const field of fields) {
    const inner = field.children[0];
    if (hasTag(field, 0)) {
      hash = hashOf(bytes, inner, "PSS hash");
    } else if (hasTag(field, 1)) {
      const [mgfOid, mgfHashNode] = sequence(inner, "PSS mask generation");
      expect(
        oid(bytes, mgfOid, "PSS mask generation") === OIDS.mgf1,
        "PSS mask generation: MGF1",
      );
      mgfHash = hashOf(bytes, mgfHashNode, "PSS MGF1 hash");
    } else if (hasTag(field, 2)) {
      saltLength = smallInteger(bytes, inner, "PSS salt length");
    }
  }
  return { hash, mgfHash, saltLength };
}

export function parseAlgorithm(
  bytes: Uint8Array,
  node: DerNode | undefined,
  what: string,
): AlgorithmInfo {
  const [oidNode, params] = sequence(node, what);
  const algorithmOid = oid(bytes, oidNode, what);
  const hash = signatureHashes[algorithmOid];
  return {
    oid: algorithmOid,
    ...(oidEntry(algorithmOid) === undefined
      ? {}
      : { name: oidName(algorithmOid) }),
    ...(hash === undefined ? {} : { hash }),
    ...(algorithmOid === OIDS.rsassaPss
      ? { pss: pssParams(bytes, params) }
      : {}),
  };
}

function bitLength(data: Uint8Array): number {
  let start = 0;
  while (start < data.length - 1 && data[start] === 0) {
    start += 1;
  }
  const first = data[start] ?? 0;
  return (
    (data.length - start - 1) * 8 +
    (first === 0 ? 0 : Math.floor(Math.log2(first)) + 1)
  );
}

/** Public parts of an SPKI before hashing; the engine adds the digests. */
export interface SpkiParts {
  readonly info: Omit<PublicKeyInfo, "spkiSha256" | "keyIdSha1">;
  readonly spki: Uint8Array;
  readonly publicKeyBits: Uint8Array;
}

function keyAlgorithm(algorithmOid: string): KeyAlgorithm {
  switch (algorithmOid) {
    case OIDS.rsaEncryption:
    case OIDS.rsassaPss:
      return "rsa";
    case OIDS.ecPublicKey:
      return "ec";
    case OIDS.ed25519:
      return "ed25519";
    case OIDS.ed448:
      return "ed448";
    case OIDS.dsa:
      return "dsa";
    default:
      // Only ML-DSA-44/65/87; the same arc holds SLH-DSA and RSA or ECDSA
      // with SHA-3 (S-10-1).
      return mlDsaParameters(algorithmOid) === undefined ? "unknown" : "ml-dsa";
  }
}

export function parseSpki(
  bytes: Uint8Array,
  node: DerNode | undefined,
): SpkiParts {
  const [algorithmNode, keyNode] = sequence(node, "SubjectPublicKeyInfo");
  const [oidNode, params] = sequence(
    algorithmNode,
    "SubjectPublicKeyInfo: algorithm",
  );
  const algorithmOid = oid(bytes, oidNode, "SubjectPublicKeyInfo: algorithm");
  const { bits, unused } = bitString(
    bytes,
    keyNode,
    "SubjectPublicKeyInfo: key",
  );
  expect(unused === 0, "SubjectPublicKeyInfo: key bits");
  const algorithm = keyAlgorithm(algorithmOid);
  let rsa: PublicKeyInfo["rsa"];
  let ec: PublicKeyInfo["ec"];
  let pss: PublicKeyInfo["pss"];
  if (algorithm === "rsa") {
    const rsaKey = readNode(bits);
    const [modulus, exponent] = sequence(rsaKey, "RSAPublicKey");
    integer(bits, modulus, "RSAPublicKey: modulus");
    const modulusBytes = content(bits, need(modulus, "RSAPublicKey: modulus"));
    rsa = {
      bits: bitLength(modulusBytes),
      exponent: integer(bits, exponent, "RSAPublicKey: exponent").decimal,
    };
    if (algorithmOid === OIDS.rsassaPss && params !== undefined) {
      pss = pssParams(bytes, params);
    }
  } else if (algorithm === "ml-dsa") {
    // RFC 9881: no parameters, and the key has the length of its set.
    expect(params === undefined, "ML-DSA parameters must be absent");
    expect(
      bits.length === mlDsaParameters(algorithmOid)?.publicKey,
      "ML-DSA public key length",
    );
  } else if (algorithm === "ec") {
    const curveOid = oid(bytes, params, "EC parameters: named curve");
    ec = {
      curve:
        oidEntry(curveOid)?.group === "curve" ? oidName(curveOid) : curveOid,
    };
  }
  return {
    info: {
      algorithm,
      oid: algorithmOid,
      ...(rsa === undefined ? {} : { rsa }),
      ...(ec === undefined ? {} : { ec }),
      ...(pss === undefined ? {} : { pss }),
    },
    spki: encoding(bytes, need(node, "SubjectPublicKeyInfo")),
    publicKeyBits: bits,
  };
}

export async function publicKeyInfo(
  parts: SpkiParts,
  digest: Digest,
): Promise<PublicKeyInfo> {
  return {
    ...parts.info,
    spkiSha256: await digest("SHA-256", parts.spki),
    keyIdSha1: await digest("SHA-1", parts.publicKeyBits),
  };
}
