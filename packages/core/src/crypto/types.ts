// SPDX-License-Identifier: Apache-2.0

export type DigestAlgorithm = "SHA-1" | "SHA-256" | "SHA-384" | "SHA-512";

/**
 * The part of WebCrypto the core relies on. The host passes it in
 * (`globalThis.crypto` in the worker and in Node), so the core itself needs
 * neither DOM nor Node types. The interface grows with the analysis.
 */
/** WebCrypto algorithms a private key is imported with (S-03-4). */
export type KeyImportAlgorithm =
  | { readonly name: "RSASSA-PKCS1-v1_5"; readonly hash: "SHA-256" }
  | { readonly name: "ECDSA"; readonly namedCurve: "P-256" | "P-384" | "P-521" }
  | { readonly name: "Ed25519" };

export type HashName = "SHA-1" | "SHA-256" | "SHA-384" | "SHA-512";

/** WebCrypto algorithms a public key is imported with to verify (S-04-2). */
export type VerifyKeyAlgorithm =
  | { readonly name: "RSASSA-PKCS1-v1_5" | "RSA-PSS"; readonly hash: HashName }
  | { readonly name: "ECDSA"; readonly namedCurve: "P-256" | "P-384" | "P-521" }
  | { readonly name: "Ed25519" };

/** Parameters of one verification. */
export type VerifyParams =
  | { readonly name: "RSASSA-PKCS1-v1_5" }
  | { readonly name: "RSA-PSS"; readonly saltLength: number }
  | { readonly name: "ECDSA"; readonly hash: HashName }
  | { readonly name: "Ed25519" };

/** Parameters of one signature, e.g. of a CSR built from a certificate (S-07-7). */
export type SignParams =
  | { readonly name: "RSASSA-PKCS1-v1_5" }
  | { readonly name: "ECDSA"; readonly hash: HashName }
  | { readonly name: "Ed25519" };

/** An imported key; opaque to the core, never part of a snapshot. */
export type KeyHandle = object;

export interface CryptoBackend {
  readonly subtle: {
    digest(
      algorithm: DigestAlgorithm,
      data: Uint8Array<ArrayBuffer>,
    ): Promise<ArrayBuffer>;
    importKey(
      format: "pkcs8" | "spki",
      keyData: Uint8Array<ArrayBuffer>,
      algorithm: KeyImportAlgorithm | VerifyKeyAlgorithm,
      extractable: false,
      keyUsages: ["sign"] | ["verify"],
    ): Promise<KeyHandle>;
    sign(
      algorithm: SignParams,
      key: KeyHandle,
      data: Uint8Array<ArrayBuffer>,
    ): Promise<ArrayBuffer>;
    verify(
      algorithm: VerifyParams,
      key: KeyHandle,
      signature: Uint8Array<ArrayBuffer>,
      data: Uint8Array<ArrayBuffer>,
    ): Promise<boolean>;
  };
}
