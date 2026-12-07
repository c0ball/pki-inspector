// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

/**
 * R1 (decision S-01-22): every browser must verify the signature algorithms of
 * the MVP with WebCrypto. The vectors come from
 * tools/corpus-gen/src/generate-webcrypto-vectors.ts.
 */
interface Vectors {
  readonly message: string;
  readonly signatures: readonly {
    readonly id: string;
    readonly importAlgorithm: Record<string, string>;
    readonly verifyAlgorithm: Record<string, string | number>;
    readonly spki: string;
    readonly signature: string;
  }[];
  readonly privateKeyImports: readonly {
    readonly id: string;
    readonly importAlgorithm: Record<string, string>;
    readonly signAlgorithm: Record<string, string>;
    readonly pkcs8: string;
    readonly spki: string;
  }[];
  readonly digests: readonly {
    readonly algorithm: string;
    readonly data: string;
    readonly hex: string;
  }[];
}

const vectors = JSON.parse(
  readFileSync(
    new URL("./fixtures/webcrypto-vectors.json", import.meta.url),
    "utf8",
  ),
) as Vectors;

test.describe("WebCrypto capabilities (R1)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  for (const vector of vectors.signatures) {
    test(`verifies ${vector.id} and rejects a tampered message`, async ({
      page,
    }) => {
      const result = await page.evaluate(
        async ({ vector, message }) => {
          const bytes = (base64: string) =>
            Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
          const key = await crypto.subtle.importKey(
            "spki",
            bytes(vector.spki),
            vector.importAlgorithm as unknown as RsaHashedImportParams,
            false,
            ["verify"],
          );
          const data = bytes(message);
          const algorithm =
            vector.verifyAlgorithm as unknown as AlgorithmIdentifier;
          const valid = await crypto.subtle.verify(
            algorithm,
            key,
            bytes(vector.signature),
            data,
          );
          data[0] = (data[0] ?? 0) ^ 0xff;
          const tampered = await crypto.subtle.verify(
            algorithm,
            key,
            bytes(vector.signature),
            data,
          );
          return { valid, tampered };
        },
        { vector, message: vectors.message },
      );
      expect(result).toEqual({ valid: true, tampered: false });
    });
  }

  for (const vector of vectors.privateKeyImports) {
    test(`imports the private key ${vector.id} and signs with it`, async ({
      page,
      browserName,
    }) => {
      // Finding of R1 (sprint 1): WebKit on macOS rejects EC keys in PKCS#8 whose
      // ECPrivateKey lacks the optional public key. The key parser therefore
      // derives the public point with @noble/curves instead of relying on the
      // import (fallback of decision S-01-22). If WebKit fixes this, the test
      // starts passing and reminds us to drop the expectation.
      test.fail(
        browserName === "webkit" &&
          process.platform === "darwin" &&
          vector.id === "ec-p256-pkcs8-without-public-key",
        "WebKit on macOS cannot import EC PKCS#8 without public key",
      );
      const verified = await page.evaluate(async (key) => {
        const bytes = (base64: string) =>
          Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
        const importAlgorithm =
          key.importAlgorithm as unknown as EcKeyImportParams;
        const signAlgorithm = key.signAlgorithm as unknown as EcdsaParams;
        const privateKey = await crypto.subtle.importKey(
          "pkcs8",
          bytes(key.pkcs8),
          importAlgorithm,
          false,
          ["sign"],
        );
        const publicKey = await crypto.subtle.importKey(
          "spki",
          bytes(key.spki),
          importAlgorithm,
          false,
          ["verify"],
        );
        const data = new TextEncoder().encode("probe");
        const signature = await crypto.subtle.sign(
          signAlgorithm,
          privateKey,
          data,
        );
        return crypto.subtle.verify(signAlgorithm, publicKey, signature, data);
      }, vector);
      expect(verified).toBe(true);
    });
  }

  for (const digest of vectors.digests) {
    test(`computes ${digest.algorithm}`, async ({ page }) => {
      const hex = await page.evaluate(async (vector) => {
        const data = Uint8Array.from(atob(vector.data), (c) => c.charCodeAt(0));
        const hash = new Uint8Array(
          await crypto.subtle.digest(vector.algorithm, data),
        );
        return [...hash]
          .map((byte) => byte.toString(16).padStart(2, "0"))
          .join("");
      }, digest);
      expect(hex).toBe(digest.hex);
    });
  }
});
