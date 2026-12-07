// SPDX-License-Identifier: Apache-2.0

export type DigestAlgorithm = "SHA-1" | "SHA-256" | "SHA-384" | "SHA-512";

/**
 * The part of WebCrypto the core relies on. The host passes it in
 * (`globalThis.crypto` in the worker and in Node), so the core itself needs
 * neither DOM nor Node types. The interface grows with the analysis.
 */
export interface CryptoBackend {
  readonly subtle: {
    digest(
      algorithm: DigestAlgorithm,
      data: Uint8Array<ArrayBuffer>,
    ): Promise<ArrayBuffer>;
  };
}
