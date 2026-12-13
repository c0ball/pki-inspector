// SPDX-License-Identifier: Apache-2.0
/**
 * Signature checks through WebCrypto (S-04-2, E10): a verifier per signature
 * algorithm. What WebCrypto cannot import or does not know is "unsupported",
 * never "invalid".
 */
import { verifyMlDsa } from "../crypto/mldsa.ts";
import { mlDsaParameters } from "../crypto/mldsaParameters.ts";
import type {
  CryptoBackend,
  HashName,
  VerifyKeyAlgorithm,
  VerifyParams,
} from "../crypto/types.ts";
import {
  UNIVERSAL,
  content,
  encodeDer,
  encodeOid,
  isUniversal,
  readNode,
} from "../detect/der.ts";
import type {
  AlgorithmInfo,
  ByteRange,
  PublicKeyInfo,
} from "../model/objects.ts";

export type UnsupportedReason = "algorithm-unknown" | "key-import-failed";

export type SignatureResult =
  | { readonly status: "valid" | "invalid" }
  | { readonly status: "unsupported"; readonly reason: UnsupportedReason };

/** What a signature check needs from a signed object. */
export interface SignedObject {
  readonly der: Uint8Array;
  readonly signatureAlgorithm: AlgorithmInfo;
  readonly signed: { readonly tbs: ByteRange; readonly signature: ByteRange };
}

/** The key that is supposed to have signed. */
export interface SigningKey {
  readonly info: PublicKeyInfo;
  /** SubjectPublicKeyInfo DER. */
  readonly spki: Uint8Array;
}

const curveSizes = { "P-256": 32, "P-384": 48, "P-521": 66 } as const;
type Curve = keyof typeof curveSizes;

const RSA_ENCRYPTION = "1.2.840.113549.1.1.1";

const own = (bytes: Uint8Array): Uint8Array<ArrayBuffer> =>
  new Uint8Array(bytes);
const slice = (der: Uint8Array, range: ByteRange): Uint8Array =>
  der.subarray(range.start, range.end);

function hashName(name: string | undefined): HashName | null {
  return name === "SHA-1" ||
    name === "SHA-256" ||
    name === "SHA-384" ||
    name === "SHA-512"
    ? name
    : null;
}

/**
 * The SPKI of an RSA key with rsaEncryption as algorithm: WebCrypto does not
 * import id-RSASSA-PSS keys, though the key bits are the same.
 */
function rsaSpki(spki: Uint8Array): Uint8Array {
  const root = readNode(spki);
  const bits = root.children[1];
  if (bits === undefined) {
    return spki;
  }
  return encodeDer(
    0x30,
    encodeDer(0x30, encodeOid(RSA_ENCRYPTION), Uint8Array.of(0x05, 0x00)),
    spki.subarray(bits.start, bits.end),
  );
}

/** ECDSA-Sig-Value (DER) as the r‖s form WebCrypto expects; null if malformed. */
export function ecdsaRaw(
  signature: Uint8Array,
  size: number,
): Uint8Array | null {
  try {
    const root = readNode(signature);
    const [r, s] = root.children;
    if (
      root.end !== signature.length ||
      !isUniversal(r, UNIVERSAL.INTEGER) ||
      !isUniversal(s, UNIVERSAL.INTEGER)
    ) {
      return null;
    }
    const out = new Uint8Array(size * 2);
    for (const [index, node] of [r, s].entries()) {
      let value = content(signature, node);
      while (value.length > size && value[0] === 0) {
        value = value.subarray(1);
      }
      if (value.length > size) {
        return null;
      }
      out.set(value, index * size + size - value.length);
    }
    return out;
  } catch {
    return null;
  }
}

interface Plan {
  readonly keyAlgorithm: VerifyKeyAlgorithm;
  readonly params: VerifyParams;
  readonly spki: Uint8Array;
  readonly signature: Uint8Array;
}

type PlanResult = Plan | SignatureResult;

const unknown: SignatureResult = {
  status: "unsupported",
  reason: "algorithm-unknown",
};
const invalid: SignatureResult = { status: "invalid" };

/** The subjectPublicKey bits of an SPKI, or null when malformed. */
function spkiPublicKey(spki: Uint8Array): Uint8Array | null {
  try {
    const bits = readNode(spki).children[1];
    if (bits === undefined || !isUniversal(bits, UNIVERSAL.BIT_STRING)) {
      return null;
    }
    const value = content(spki, bits);
    return value[0] === 0 ? value.subarray(1) : null;
  } catch {
    return null;
  }
}

/** Picks the verifier for the signature algorithm and the signing key. */
function plan(object: SignedObject, key: SigningKey): PlanResult {
  const algorithm = object.signatureAlgorithm;
  const signature = slice(object.der, object.signed.signature);
  const oid = algorithm.oid;
  if (oid === "1.3.101.112") {
    return key.info.algorithm === "ed25519"
      ? {
          keyAlgorithm: { name: "Ed25519" },
          params: { name: "Ed25519" },
          spki: key.spki,
          signature,
        }
      : invalid;
  }
  if (
    oid.startsWith("1.2.840.113549.1.1.") &&
    oid !== "1.2.840.113549.1.1.10"
  ) {
    const hash = hashName(algorithm.hash);
    if (hash === null) {
      return unknown;
    }
    return key.info.algorithm === "rsa"
      ? {
          keyAlgorithm: { name: "RSASSA-PKCS1-v1_5", hash },
          params: { name: "RSASSA-PKCS1-v1_5" },
          spki: rsaSpki(key.spki),
          signature,
        }
      : invalid;
  }
  if (oid === "1.2.840.113549.1.1.10") {
    const pss = algorithm.pss;
    const hash = hashName(pss?.hash);
    // WebCrypto uses MGF1 with the message hash; other combinations are not checkable.
    if (pss === undefined || hash === null || pss.mgfHash !== pss.hash) {
      return unknown;
    }
    return key.info.algorithm === "rsa"
      ? {
          keyAlgorithm: { name: "RSA-PSS", hash },
          params: { name: "RSA-PSS", saltLength: pss.saltLength },
          spki: rsaSpki(key.spki),
          signature,
        }
      : invalid;
  }
  if (oid.startsWith("1.2.840.10045.4.")) {
    const hash = hashName(algorithm.hash);
    if (hash === null) {
      return unknown;
    }
    if (key.info.algorithm !== "ec") {
      return invalid;
    }
    const curve = key.info.ec?.curve;
    if (curve === undefined || !(curve in curveSizes)) {
      return unknown;
    }
    const raw = ecdsaRaw(signature, curveSizes[curve as Curve]);
    if (raw === null) {
      return invalid;
    }
    return {
      keyAlgorithm: { name: "ECDSA", namedCurve: curve as Curve },
      params: { name: "ECDSA", hash },
      spki: key.spki,
      signature: raw,
    };
  }
  return unknown;
}

/** Checks that `key` made the signature of `object`. */
export async function verifySignature(
  crypto: CryptoBackend,
  object: SignedObject,
  key: SigningKey,
): Promise<SignatureResult> {
  // ML-DSA in the core, not through WebCrypto (S-10-2, S-10-8).
  const oid = object.signatureAlgorithm.oid;
  if (mlDsaParameters(oid) !== undefined) {
    if (key.info.algorithm !== "ml-dsa" || key.info.oid !== oid) {
      return invalid;
    }
    const publicKey = spkiPublicKey(key.spki);
    return {
      status:
        publicKey !== null &&
        verifyMlDsa(
          oid,
          publicKey,
          slice(object.der, object.signed.signature),
          slice(object.der, object.signed.tbs),
        )
          ? "valid"
          : "invalid",
    };
  }
  const chosen = plan(object, key);
  if ("status" in chosen) {
    return chosen;
  }
  let handle: object;
  try {
    handle = await crypto.subtle.importKey(
      "spki",
      own(chosen.spki),
      chosen.keyAlgorithm,
      false,
      ["verify"],
    );
  } catch {
    return { status: "unsupported", reason: "key-import-failed" };
  }
  try {
    const ok = await crypto.subtle.verify(
      chosen.params,
      handle,
      own(chosen.signature),
      own(slice(object.der, object.signed.tbs)),
    );
    return { status: ok ? "valid" : "invalid" };
  } catch {
    return invalid;
  }
}
