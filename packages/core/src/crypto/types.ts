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

/** An imported key; opaque to the core, never part of a snapshot. */
export type KeyHandle = object;

export interface CryptoBackend {
  readonly subtle: {
    digest(
      algorithm: DigestAlgorithm,
      data: Uint8Array<ArrayBuffer>,
    ): Promise<ArrayBuffer>;
    importKey(
      format: "pkcs8",
      keyData: Uint8Array<ArrayBuffer>,
      algorithm: KeyImportAlgorithm,
      extractable: false,
      keyUsages: ["sign"],
    ): Promise<KeyHandle>;
  };
}
