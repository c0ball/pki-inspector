// SPDX-License-Identifier: Apache-2.0
/**
 * What can be read from a private key without decrypting or parsing it fully:
 * format, algorithm, size or curve, and the public key where it sits in the
 * structure (S-02-15). RSA keys always carry it, SEC1 and PKCS#8 EC keys
 * usually, Ed25519 only in PKCS#8 v2 (OneAsymmetricKey). Deriving a missing
 * public key is left to S3. Nothing here hashes or copies secret bytes; the
 * result describes the public half only.
 */
import { mlDsaParameters } from "../crypto/mldsaParameters.ts";
import type { KeyAlgorithm } from "../model/objects.ts";
import {
  type DerNode,
  UNIVERSAL,
  content,
  encodeDer,
  encodeOid,
  encoding,
  isContext,
  isUniversal,
  readNode,
  readOid,
} from "./der.ts";
import { OID, type PrivateKeyFormat } from "./sniff.ts";

export interface KeyFacts {
  readonly algorithm: KeyAlgorithm;
  readonly oid: string;
  readonly params: { readonly bits?: number; readonly curve?: string };
  /** SubjectPublicKeyInfo DER, if the key carries its public half. */
  readonly spki: Uint8Array | null;
  /** The subjectPublicKey bits (without the unused-bits byte), for the key id. */
  readonly publicKeyBits: Uint8Array | null;
  readonly rsa?: { readonly bits: number; readonly exponent: string };
}

const curveNames: Readonly<Record<string, string>> = {
  "1.2.840.10045.3.1.7": "P-256",
  "1.3.132.0.34": "P-384",
  "1.3.132.0.35": "P-521",
};

export function curveName(oid: string): string {
  return curveNames[oid] ?? oid;
}

const NULL = new Uint8Array([0x05, 0x00]);

function unsignedBits(bytes: Uint8Array): number {
  let start = 0;
  while (start < bytes.length - 1 && bytes[start] === 0) {
    start += 1;
  }
  const first = bytes[start] ?? 0;
  return (
    (bytes.length - start - 1) * 8 +
    (first === 0 ? 0 : Math.floor(Math.log2(first)) + 1)
  );
}

function bigIntOf(bytes: Uint8Array): bigint {
  let value = 0n;
  for (const byte of bytes) {
    value = value * 256n + BigInt(byte);
  }
  return value;
}

function spkiFrom(algorithm: Uint8Array, bitString: Uint8Array): Uint8Array {
  return encodeDer(0x30, encodeDer(0x30, algorithm), bitString);
}

function rsaFacts(der: Uint8Array, key: DerNode): KeyFacts | null {
  const [, modulus, exponent] = key.children;
  if (
    !isUniversal(modulus, UNIVERSAL.INTEGER) ||
    !isUniversal(exponent, UNIVERSAL.INTEGER)
  ) {
    return null;
  }
  const publicKey = encodeDer(
    0x30,
    encoding(der, modulus),
    encoding(der, exponent),
  );
  const bits = new Uint8Array(publicKey.length + 1);
  bits.set(publicKey, 1);
  return {
    algorithm: "rsa",
    oid: OID.rsaEncryption,
    params: { bits: unsignedBits(content(der, modulus)) },
    spki: spkiFrom(
      new Uint8Array([...encodeOid(OID.rsaEncryption), ...NULL]),
      encodeDer(0x03, bits),
    ),
    publicKeyBits: publicKey,
    rsa: {
      bits: unsignedBits(content(der, modulus)),
      exponent: bigIntOf(content(der, exponent)).toString(10),
    },
  };
}

/** ECPrivateKey (SEC1); `curveOid` comes from PKCS#8 when the key omits it. */
function ecFacts(
  der: Uint8Array,
  key: DerNode,
  curveOid: string | null,
): KeyFacts {
  const parameters = key.children.find((node) => isContext(node, 0));
  const publicKey = key.children.find((node) => isContext(node, 1));
  const named = parameters?.children[0];
  const curve = (named === undefined ? null : readOid(der, named)) ?? curveOid;
  const bitString = publicKey?.children[0];
  const hasPublic = isUniversal(bitString, UNIVERSAL.BIT_STRING);
  const bits = hasPublic ? content(der, bitString).subarray(1) : null;
  return {
    algorithm: "ec",
    oid: OID.ecPublicKey,
    params: curve === null ? {} : { curve: curveName(curve) },
    spki:
      hasPublic && curve !== null
        ? spkiFrom(
            new Uint8Array([
              ...encodeOid(OID.ecPublicKey),
              ...encodeOid(curve),
            ]),
            encoding(der, bitString),
          )
        : null,
    publicKeyBits: bits,
  };
}

function unknownFacts(oid: string): KeyFacts {
  return {
    algorithm: "unknown",
    oid,
    params: {},
    spki: null,
    publicKeyBits: null,
  };
}

function pkcs8Facts(der: Uint8Array, root: DerNode): KeyFacts {
  const [, algorithm, privateKey, ...rest] = root.children;
  const oidNode = algorithm?.children[0];
  const oid = oidNode === undefined ? "" : (readOid(der, oidNode) ?? "");
  const inner = privateKey === undefined ? null : content(der, privateKey);
  try {
    if (oid === OID.rsaEncryption && inner !== null) {
      return rsaFacts(inner, readNode(inner)) ?? unknownFacts(oid);
    }
    if (oid === OID.ecPublicKey && inner !== null) {
      const paramNode = algorithm?.children[1];
      const curveOid = paramNode === undefined ? null : readOid(der, paramNode);
      return ecFacts(inner, readNode(inner), curveOid);
    }
  } catch {
    return unknownFacts(oid);
  }
  if (mlDsaParameters(oid) !== undefined) {
    // The public key, if any, sits in OneAsymmetricKey v2 [1]; otherwise
    // prepareKey computes it from the seed or the expanded key (S-10-3).
    const publicKey = rest.find((node) => isContext(node, 1));
    const bitString =
      publicKey === undefined ? null : encodeDer(0x03, content(der, publicKey));
    return {
      algorithm: "ml-dsa",
      oid,
      params: {},
      spki: bitString === null ? null : spkiFrom(encodeOid(oid), bitString),
      publicKeyBits:
        publicKey === undefined ? null : content(der, publicKey).subarray(1),
    };
  }
  if (oid === OID.ed25519 || oid === OID.ed448) {
    // OneAsymmetricKey v2: publicKey [1] IMPLICIT BIT STRING
    const publicKey = rest.find((node) => isContext(node, 1));
    const bitString =
      publicKey === undefined ? null : encodeDer(0x03, content(der, publicKey));
    return {
      algorithm: oid === OID.ed25519 ? "ed25519" : "ed448",
      oid,
      params: {},
      spki: bitString === null ? null : spkiFrom(encodeOid(oid), bitString),
      publicKeyBits:
        publicKey === undefined ? null : content(der, publicKey).subarray(1),
    };
  }
  return unknownFacts(oid);
}

/** Facts of a readable (not encrypted) private key. */
export function keyFacts(
  der: Uint8Array,
  root: DerNode,
  format: Exclude<PrivateKeyFormat, "pkcs8-encrypted">,
): KeyFacts {
  switch (format) {
    case "pkcs1":
      return rsaFacts(der, root) ?? unknownFacts(OID.rsaEncryption);
    case "sec1":
      return ecFacts(der, root, null);
    case "pkcs8":
      return pkcs8Facts(der, root);
  }
}
