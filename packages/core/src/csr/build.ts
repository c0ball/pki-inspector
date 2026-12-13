// SPDX-License-Identifier: Apache-2.0
/**
 * A PKCS#10 CSR with the properties of a certificate (V-07-3 a, V-07-4,
 * S-07-7): subject and the requestable extensions copied byte for byte,
 * signed in the worker with the matching private key. Only the CSR leaves.
 */
import { isMlDsaVaultKey, signMlDsa } from "../crypto/mldsa.ts";
import type { CryptoBackend, HashName, KeyHandle } from "../crypto/types.ts";
import { encodeDer, encodeOid } from "../detect/der.ts";
import type { CertificateObject, ExtensionInfo } from "../model/objects.ts";

/** Extensions a CSR can ask for (V-07-4); everything else the CA sets. */
export const CSR_EXTENSIONS = [
  "2.5.29.17", // subjectAltName
  "2.5.29.15", // keyUsage
  "2.5.29.37", // extKeyUsage
  "2.5.29.19", // basicConstraints
] as const;

const EXTENSION_REQUEST = "1.2.840.113549.1.9.14";

/** How a key signs (S-07-1). */
export type CsrSigner =
  | { readonly kind: "rsa" }
  | { readonly kind: "ecdsa"; readonly curve: "P-256" | "P-384" | "P-521" }
  | { readonly kind: "ed25519" }
  /** Pure ML-DSA with an empty context, signed in the core (S-10-4). */
  | { readonly kind: "ml-dsa"; readonly oid: string };

const ecdsa: Readonly<
  Record<
    "P-256" | "P-384" | "P-521",
    { oid: string; hash: HashName; size: number }
  >
> = {
  "P-256": { oid: "1.2.840.10045.4.3.2", hash: "SHA-256", size: 32 },
  "P-384": { oid: "1.2.840.10045.4.3.3", hash: "SHA-384", size: 48 },
  "P-521": { oid: "1.2.840.10045.4.3.4", hash: "SHA-512", size: 66 },
};

const seq = (...parts: readonly Uint8Array[]): Uint8Array =>
  encodeDer(0x30, ...parts);
const NULL = Uint8Array.of(0x05, 0x00);
const TRUE = Uint8Array.of(0x01, 0x01, 0xff);

/** A non-negative INTEGER from big-endian bytes, minimally encoded. */
function integer(bytes: Uint8Array): Uint8Array {
  let start = 0;
  while (start < bytes.length - 1 && bytes[start] === 0) {
    start += 1;
  }
  const value = bytes.subarray(start);
  const pad = (value[0] ?? 0) & 0x80 ? [Uint8Array.of(0)] : [];
  return encodeDer(0x02, ...pad, value);
}

/** WebCrypto gives ECDSA signatures as r‖s; X.509 wants DER (RFC 3279). */
export function ecdsaDer(raw: Uint8Array): Uint8Array {
  const half = raw.length / 2;
  return seq(integer(raw.subarray(0, half)), integer(raw.subarray(half)));
}

function extension(info: ExtensionInfo): Uint8Array {
  return seq(
    encodeOid(info.oid),
    ...(info.critical ? [TRUE] : []),
    encodeDer(0x04, info.der),
  );
}

/** The extensions of a certificate a CSR asks for, in certificate order. */
export function requestableExtensions(
  certificate: CertificateObject,
): ExtensionInfo[] {
  return certificate.extensions.filter((entry) =>
    (CSR_EXTENSIONS as readonly string[]).includes(entry.oid),
  );
}

/** CertificationRequestInfo (RFC 2986, 4.1) with the certificate's subject and key. */
export function requestInfo(certificate: CertificateObject): Uint8Array {
  const { start, end } = certificate.signed.spki;
  const extensions = requestableExtensions(certificate);
  const attributes =
    extensions.length === 0
      ? []
      : [
          seq(
            encodeOid(EXTENSION_REQUEST),
            encodeDer(0x31, seq(...extensions.map(extension))),
          ),
        ];
  return seq(
    Uint8Array.of(0x02, 0x01, 0x00),
    certificate.subject.der,
    certificate.der.subarray(start, end),
    encodeDer(0xa0, ...attributes),
  );
}

const own = (bytes: Uint8Array): Uint8Array<ArrayBuffer> => {
  const copy = new Uint8Array(new ArrayBuffer(bytes.length));
  copy.set(bytes);
  return copy;
};

/** Builds and signs the CSR; the key stays a handle (S-07-7). */
export async function buildCsr(
  certificate: CertificateObject,
  key: KeyHandle,
  signer: CsrSigner,
  crypto: CryptoBackend,
): Promise<Uint8Array> {
  const info = requestInfo(certificate);
  let algorithm: Uint8Array;
  let signature: Uint8Array;
  switch (signer.kind) {
    case "rsa":
      algorithm = seq(encodeOid("1.2.840.113549.1.1.11"), NULL);
      signature = new Uint8Array(
        await crypto.subtle.sign({ name: "RSASSA-PKCS1-v1_5" }, key, own(info)),
      );
      break;
    case "ecdsa": {
      const curve = ecdsa[signer.curve];
      algorithm = seq(encodeOid(curve.oid));
      signature = ecdsaDer(
        new Uint8Array(
          await crypto.subtle.sign(
            { name: "ECDSA", hash: curve.hash },
            key,
            own(info),
          ),
        ),
      );
      break;
    }
    case "ed25519":
      algorithm = seq(encodeOid("1.3.101.112"));
      signature = new Uint8Array(
        await crypto.subtle.sign({ name: "Ed25519" }, key, own(info)),
      );
      break;
    case "ml-dsa":
      if (!isMlDsaVaultKey(key) || key.oid !== signer.oid) {
        throw new Error("The key is no ML-DSA key of this parameter set");
      }
      // RFC 9881: the AlgorithmIdentifier has no parameters.
      algorithm = seq(encodeOid(signer.oid));
      signature = signMlDsa(key, info);
      break;
  }
  return seq(info, algorithm, encodeDer(0x03, Uint8Array.of(0), signature));
}

const ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function base64(bytes: Uint8Array): string {
  const digit = (value: number): string => ALPHABET.charAt(value & 63);
  let out = "";
  for (let index = 0; index < bytes.length; index += 3) {
    const a = bytes[index] ?? 0;
    const b = bytes[index + 1];
    const c = bytes[index + 2];
    const triple = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
    out += digit(triple >> 18) + digit(triple >> 12);
    out += b === undefined ? "=" : digit(triple >> 6);
    out += c === undefined ? "=" : digit(triple);
  }
  return out;
}

/** PEM with 64 characters per line (RFC 7468). */
export function pem(label: string, der: Uint8Array): string {
  const lines = base64(der).match(/.{1,64}/gu) ?? [];
  return [
    `-----BEGIN ${label}-----`,
    ...lines,
    `-----END ${label}-----`,
    "",
  ].join("\n");
}

/** File name base from the CN (S-07-3): `api.example.com`, `wildcard.example.com`. */
export function csrFileBase(certificate: CertificateObject): string {
  const cn = certificate.subject.rdns
    .flat()
    .findLast((value) => value.type === "2.5.4.3")?.value;
  const cleaned = (cn ?? "")
    .replaceAll("*", "wildcard")
    .replace(/[^A-Za-z0-9._-]+/gu, "-")
    .replace(/^[.-]+|[.-]+$/gu, "");
  return cleaned === "" ? "request" : cleaned;
}
