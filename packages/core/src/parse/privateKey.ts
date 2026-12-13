// SPDX-License-Identifier: Apache-2.0
/**
 * Prepares a readable private key for the key vault (S-03-3, S-03-4): derives
 * a missing public key with @noble/curves (EC on the MVP curves, Ed25519)
 * and builds the PKCS#8 that WebCrypto imports, with the public key inside so
 * that WebKit on macOS imports EC keys too (R1). Runs in the worker only; the
 * secret bytes never reach a snapshot.
 */
import { type MlDsaVaultKey, readMlDsaPrivateKey } from "../crypto/mldsa.ts";
import { ed25519 } from "@noble/curves/ed25519.js";
import { p256, p384, p521 } from "@noble/curves/nist.js";
import {
  type DerNode,
  UNIVERSAL,
  content,
  encodeDer,
  encodeOid,
  isUniversal,
  readNode,
} from "../detect/der.ts";
import type { KeyFacts } from "../detect/keys.ts";
import type { PrivateKeyFormat } from "../detect/sniff.ts";
import { OIDS } from "./algorithm.ts";

import type { KeyImportAlgorithm as ImportAlgorithm } from "../crypto/types.ts";

export interface PreparedKey {
  readonly facts: KeyFacts;
  /** True when the public key was computed from the private key. */
  readonly derived: boolean;
  /** PKCS#8 for the import; null for algorithms the MVP does not import. */
  readonly pkcs8: Uint8Array | null;
  readonly algorithm: ImportAlgorithm | null;
  /** ML-DSA keys go to the vault as bytes, not through WebCrypto (S-10-9). */
  readonly mlDsa?: MlDsaVaultKey;
}

const curves = {
  "P-256": { oid: "1.2.840.10045.3.1.7", size: 32, curve: p256 },
  "P-384": { oid: "1.3.132.0.34", size: 48, curve: p384 },
  "P-521": { oid: "1.3.132.0.35", size: 66, curve: p521 },
} as const;

type CurveName = keyof typeof curves;

const NULL = Uint8Array.of(0x05, 0x00);
const VERSION_0 = Uint8Array.of(0x02, 0x01, 0x00);
const VERSION_1 = Uint8Array.of(0x02, 0x01, 0x01);

function pkcs8(algorithm: Uint8Array, privateKey: Uint8Array): Uint8Array {
  return encodeDer(
    0x30,
    VERSION_0,
    encodeDer(0x30, algorithm),
    encodeDer(0x04, privateKey),
  );
}

function spki(algorithm: Uint8Array, publicKey: Uint8Array): Uint8Array {
  return encodeDer(
    0x30,
    encodeDer(0x30, algorithm),
    encodeDer(0x03, Uint8Array.of(0, ...publicKey)),
  );
}

function leftPad(bytes: Uint8Array, size: number): Uint8Array | null {
  if (bytes.length > size) {
    return null;
  }
  const out = new Uint8Array(size);
  out.set(bytes, size - bytes.length);
  return out;
}

/** The ECPrivateKey of a SEC1 or PKCS#8 key, or null. */
function ecPrivateKey(
  der: Uint8Array,
  root: DerNode,
  format: PrivateKeyFormat,
): { bytes: Uint8Array; node: DerNode } | null {
  if (format === "sec1") {
    return { bytes: der, node: root };
  }
  const inner = root.children[2];
  if (!isUniversal(inner, UNIVERSAL.OCTET_STRING)) {
    return null;
  }
  const bytes = content(der, inner);
  return { bytes, node: readNode(bytes) };
}

function prepareEc(
  der: Uint8Array,
  root: DerNode,
  format: PrivateKeyFormat,
  facts: KeyFacts,
): PreparedKey {
  const unchanged: PreparedKey = {
    facts,
    derived: false,
    pkcs8: null,
    algorithm: null,
  };
  const name = facts.params.curve;
  if (name === undefined || !(name in curves)) {
    return unchanged;
  }
  const curve = curves[name as CurveName];
  const sec1 = ecPrivateKey(der, root, format);
  const scalarNode = sec1?.node.children[1];
  if (sec1 === null || !isUniversal(scalarNode, UNIVERSAL.OCTET_STRING)) {
    return unchanged;
  }
  const scalar = leftPad(content(sec1.bytes, scalarNode), curve.size);
  if (scalar === null) {
    return unchanged;
  }
  let point = facts.publicKeyBits;
  let derived = false;
  if (point === null) {
    try {
      point = curve.curve.getPublicKey(scalar, false);
      derived = true;
    } catch {
      return unchanged;
    }
  }
  const algorithm = Uint8Array.of(
    ...encodeOid(OIDS.ecPublicKey),
    ...encodeOid(curve.oid),
  );
  const ecKey = encodeDer(
    0x30,
    VERSION_1,
    encodeDer(0x04, scalar),
    encodeDer(0xa1, encodeDer(0x03, Uint8Array.of(0, ...point))),
  );
  return {
    facts: derived
      ? { ...facts, spki: spki(algorithm, point), publicKeyBits: point }
      : facts,
    derived,
    pkcs8: pkcs8(algorithm, ecKey),
    algorithm: { name: "ECDSA", namedCurve: name as CurveName },
  };
}

function prepareEd25519(
  der: Uint8Array,
  root: DerNode,
  facts: KeyFacts,
): PreparedKey {
  const unchanged: PreparedKey = {
    facts,
    derived: false,
    pkcs8: null,
    algorithm: null,
  };
  const privateKey = root.children[2];
  if (!isUniversal(privateKey, UNIVERSAL.OCTET_STRING)) {
    return unchanged;
  }
  const seedNode = readNode(content(der, privateKey));
  const seed = content(content(der, privateKey), seedNode);
  if (!isUniversal(seedNode, UNIVERSAL.OCTET_STRING) || seed.length !== 32) {
    return unchanged;
  }
  let publicKey = facts.publicKeyBits;
  let derived = false;
  if (publicKey === null) {
    publicKey = ed25519.getPublicKey(seed);
    derived = true;
  }
  const algorithm = encodeOid(OIDS.ed25519);
  return {
    facts: derived
      ? { ...facts, spki: spki(algorithm, publicKey), publicKeyBits: publicKey }
      : facts,
    derived,
    pkcs8: pkcs8(algorithm, encodeDer(0x04, seed)),
    algorithm: { name: "Ed25519" },
  };
}

/**
 * ML-DSA (S-10-3): the public key from the seed or the expanded key, the
 * expanded key for the vault. Inconsistent keys never get here; detection
 * reports them as unreadable.
 */
function prepareMlDsa(
  der: Uint8Array,
  root: DerNode,
  facts: KeyFacts,
): PreparedKey {
  const unchanged: PreparedKey = {
    facts,
    derived: false,
    pkcs8: null,
    algorithm: null,
  };
  const privateKey = root.children[2];
  if (!isUniversal(privateKey, UNIVERSAL.OCTET_STRING)) {
    return unchanged;
  }
  const key = readMlDsaPrivateKey(facts.oid, content(der, privateKey));
  if (!key.ok) {
    return unchanged;
  }
  const algorithm = encodeOid(facts.oid);
  return {
    facts: {
      ...facts,
      spki: spki(algorithm, key.publicKey),
      publicKeyBits: key.publicKey,
    },
    derived: facts.publicKeyBits === null,
    pkcs8: null,
    algorithm: null,
    mlDsa: { kind: "ml-dsa", oid: facts.oid, secretKey: key.secretKey },
  };
}

/** Derives what is missing and builds the PKCS#8 for the import. */
export function prepareKey(
  der: Uint8Array,
  format: Exclude<PrivateKeyFormat, "pkcs8-encrypted">,
  facts: KeyFacts,
): PreparedKey {
  const unchanged: PreparedKey = {
    facts,
    derived: false,
    pkcs8: null,
    algorithm: null,
  };
  try {
    const root = readNode(der);
    switch (facts.algorithm) {
      case "rsa":
        return {
          facts,
          derived: false,
          pkcs8:
            format === "pkcs1"
              ? pkcs8(
                  Uint8Array.of(...encodeOid(OIDS.rsaEncryption), ...NULL),
                  der,
                )
              : der,
          algorithm: { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
        };
      case "ec":
        return prepareEc(der, root, format, facts);
      case "ed25519":
        return format === "pkcs8"
          ? prepareEd25519(der, root, facts)
          : unchanged;
      case "ml-dsa":
        return format === "pkcs8" ? prepareMlDsa(der, root, facts) : unchanged;
      default:
        return unchanged;
    }
  } catch {
    return unchanged;
  }
}
