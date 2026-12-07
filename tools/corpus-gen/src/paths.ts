// SPDX-License-Identifier: Apache-2.0
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const repositoryRoot = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../..",
);
export const corpusRoot = join(repositoryRoot, "corpus");
export const corpusKeysDir = join(corpusRoot, "keys");
export const webcryptoVectorsFile = join(
  repositoryRoot,
  "apps/web/e2e/fixtures/webcrypto-vectors.json",
);

/** Path of a fixed corpus test key, e.g. `keyPath("ec-p256")`. */
export function keyPath(name: string): string {
  return join(corpusKeysDir, `${name}.key.pem`);
}
