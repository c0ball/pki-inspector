// SPDX-License-Identifier: Apache-2.0
/**
 * Generates the fixed test keys of the corpus once. Generators reuse them, so
 * subject key identifiers and fingerprints stay stable across regenerations.
 *
 *   pnpm --filter @pki-inspector/corpus-gen keys           # create missing keys
 *   pnpm --filter @pki-inspector/corpus-gen keys --force   # replace all keys
 *
 * These keys exist only for tests. They protect nothing.
 */
import { generateKeyPairSync, type KeyObject } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { relative } from "node:path";
import { corpusKeysDir, keyPath, repositoryRoot } from "./paths.ts";

const keySpecs: readonly {
  readonly name: string;
  readonly create: () => KeyObject;
}[] = [
  {
    name: "rsa-2048",
    create: () =>
      generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey,
  },
  {
    name: "rsa-3072",
    create: () =>
      generateKeyPairSync("rsa", { modulusLength: 3072 }).privateKey,
  },
  {
    name: "rsa-4096",
    create: () =>
      generateKeyPairSync("rsa", { modulusLength: 4096 }).privateKey,
  },
  {
    name: "ec-p256",
    create: () => generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey,
  },
  {
    name: "ec-p384",
    create: () => generateKeyPairSync("ec", { namedCurve: "P-384" }).privateKey,
  },
  {
    name: "ec-p521",
    create: () => generateKeyPairSync("ec", { namedCurve: "P-521" }).privateKey,
  },
  { name: "ed25519", create: () => generateKeyPairSync("ed25519").privateKey },
  // Algorithms outside the MVP, shown as "not verifiable" (S-03-18).
  { name: "ed448", create: () => generateKeyPairSync("ed448").privateKey },
  {
    name: "ec-brainpoolp256r1",
    create: () =>
      generateKeyPairSync("ec", { namedCurve: "brainpoolP256r1" }).privateKey,
  },
  {
    name: "dsa-2048",
    create: () =>
      generateKeyPairSync("dsa", { modulusLength: 2048, divisorLength: 256 })
        .privateKey,
  },
];

function main(): void {
  const force = process.argv.includes("--force");
  mkdirSync(corpusKeysDir, { recursive: true });
  for (const spec of keySpecs) {
    const path = keyPath(spec.name);
    const shown = relative(repositoryRoot, path);
    if (existsSync(path) && !force) {
      console.log(`kept     ${shown}`);
      continue;
    }
    const pem = spec.create().export({ format: "pem", type: "pkcs8" });
    writeFileSync(path, pem);
    console.log(`written  ${shown}`);
  }
}

main();
