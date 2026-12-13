// SPDX-License-Identifier: Apache-2.0
/**
 * ML-DSA (FIPS 204) in X.509 after RFC 9881, sprint 10. Verifying and
 * signing run in the core with @noble/post-quantum, the same in every
 * browser and in Node (S-10-2, S-10-8): Firefox and Safari have no ML-DSA in
 * WebCrypto yet (R5). Pure ML-DSA only, with an empty context; HashML-DSA is
 * not part of RFC 9881.
 */
import { ml_dsa44, ml_dsa65, ml_dsa87 } from "@noble/post-quantum/ml-dsa.js";
import {
  content,
  isContext,
  isUniversal,
  readNode,
  UNIVERSAL,
} from "../detect/der.ts";

const ML_DSA = {
  "2.16.840.1.101.3.4.3.17": { name: "ML-DSA-44", category: 2, dsa: ml_dsa44 },
  "2.16.840.1.101.3.4.3.18": { name: "ML-DSA-65", category: 3, dsa: ml_dsa65 },
  "2.16.840.1.101.3.4.3.19": { name: "ML-DSA-87", category: 5, dsa: ml_dsa87 },
} as const;

type MlDsaOid = keyof typeof ML_DSA;

/** What the interface shows of a parameter set (S-10-6). */
export interface MlDsaParameters {
  readonly name: "ML-DSA-44" | "ML-DSA-65" | "ML-DSA-87";
  /** NIST security category of FIPS 204. */
  readonly category: 2 | 3 | 5;
  /** Sizes in bytes. */
  readonly publicKey: number;
  readonly signature: number;
}

const isMlDsaOid = (oid: string): oid is MlDsaOid => oid in ML_DSA;

/** The parameter set of an ML-DSA OID, or undefined for any other OID. */
export function mlDsaParameters(oid: string): MlDsaParameters | undefined {
  if (!isMlDsaOid(oid)) {
    return undefined;
  }
  const entry = ML_DSA[oid];
  return {
    name: entry.name,
    category: entry.category,
    publicKey: entry.dsa.lengths.publicKey ?? 0,
    signature: entry.dsa.lengths.signature ?? 0,
  };
}

/**
 * An ML-DSA key in the key vault: the expanded secret key as bytes, because
 * WebCrypto cannot hold it in every browser (S-10-9). It never leaves the
 * engine and never enters a snapshot.
 */
export interface MlDsaVaultKey {
  readonly kind: "ml-dsa";
  readonly oid: string;
  readonly secretKey: Uint8Array;
}

export function isMlDsaVaultKey(key: object): key is MlDsaVaultKey {
  return "kind" in key && key.kind === "ml-dsa";
}

/** Checks a pure ML-DSA signature; false for any malformed input. */
export function verifyMlDsa(
  oid: string,
  publicKey: Uint8Array,
  signature: Uint8Array,
  message: Uint8Array,
): boolean {
  if (!isMlDsaOid(oid)) {
    return false;
  }
  const { dsa } = ML_DSA[oid];
  if (
    publicKey.length !== dsa.lengths.publicKey ||
    signature.length !== dsa.lengths.signature
  ) {
    return false;
  }
  try {
    return dsa.verify(signature, message, publicKey);
  } catch {
    return false;
  }
}

/** Signs with fresh randomness ("hedged", the default of FIPS 204, S-10-4). */
export function signMlDsa(key: MlDsaVaultKey, message: Uint8Array): Uint8Array {
  if (!isMlDsaOid(key.oid)) {
    throw new Error(`Not an ML-DSA key: ${key.oid}`);
  }
  return ML_DSA[key.oid].dsa.sign(message, key.secretKey);
}

/** A readable ML-DSA private key, or why it cannot be used. */
export type MlDsaPrivateKey =
  | {
      readonly ok: true;
      readonly form: "seed" | "expanded" | "both";
      readonly publicKey: Uint8Array;
      readonly secretKey: Uint8Array;
    }
  | { readonly ok: false; readonly reason: "malformed" | "inconsistent" };

const equal = (a: Uint8Array, b: Uint8Array): boolean =>
  a.length === b.length && a.every((byte, index) => byte === b[index]);

/**
 * Reads the privateKey OCTET STRING content of an ML-DSA PKCS#8 key
 * (RFC 9881, 6): `seed [0] IMPLICIT OCTET STRING (32)`, `expandedKey OCTET
 * STRING` or `both SEQUENCE { seed, expandedKey }`. The public key comes from
 * the seed or from the expanded key; with both, they must agree (S-10-3).
 */
export function readMlDsaPrivateKey(
  oid: string,
  privateKey: Uint8Array,
): MlDsaPrivateKey {
  const malformed = { ok: false, reason: "malformed" } as const;
  if (!isMlDsaOid(oid)) {
    return malformed;
  }
  const { dsa } = ML_DSA[oid];
  try {
    const root = readNode(privateKey);
    if (root.end !== privateKey.length) {
      return malformed;
    }
    const fromSeed = (seed: Uint8Array) =>
      seed.length === dsa.lengths.seed ? dsa.keygen(seed) : null;
    if (isContext(root, 0) && !root.constructed) {
      const keys = fromSeed(content(privateKey, root));
      return keys === null ? malformed : { ok: true, form: "seed", ...keys };
    }
    const universal = (tagNumber: number) =>
      root.tagClass === "universal" && root.tagNumber === tagNumber;
    if (universal(UNIVERSAL.OCTET_STRING)) {
      const secretKey = content(privateKey, root);
      if (secretKey.length !== dsa.lengths.secretKey) {
        return malformed;
      }
      return {
        ok: true,
        form: "expanded",
        publicKey: dsa.getPublicKey(secretKey),
        secretKey: secretKey.slice(),
      };
    }
    if (universal(UNIVERSAL.SEQUENCE)) {
      const [seedNode, expandedNode, ...rest] = root.children;
      if (
        rest.length > 0 ||
        !isUniversal(seedNode, UNIVERSAL.OCTET_STRING) ||
        !isUniversal(expandedNode, UNIVERSAL.OCTET_STRING)
      ) {
        return malformed;
      }
      const keys = fromSeed(content(privateKey, seedNode));
      if (keys === null) {
        return malformed;
      }
      return equal(keys.secretKey, content(privateKey, expandedNode))
        ? { ok: true, form: "both", ...keys }
        : { ok: false, reason: "inconsistent" };
    }
    return malformed;
  } catch {
    return malformed;
  }
}
