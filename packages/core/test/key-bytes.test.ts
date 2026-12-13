// SPDX-License-Identifier: Apache-2.0
/**
 * No snapshot carries private key material (S-06-11, MVP acceptance): for
 * every corpus case with a private key, the serialised snapshot contains
 * neither the key's DER nor its secret values, in hex, Base64 or Base64url.
 */
import { createPrivateKey } from "node:crypto";
import { describe, expect, test } from "vitest";
import { content, readNode } from "../src/detect/der.ts";
import { createEngine } from "../src/index.ts";
import { loadCases, readCaseInput, type LoadedCase } from "./corpus.ts";

const PEM =
  /-----BEGIN ((?:RSA |EC )?PRIVATE KEY)-----([\s\S]*?)-----END \1-----/gu;

/** Every unencrypted private key PEM block in the inputs of a case. */
function privateKeys(testCase: LoadedCase): string[] {
  const keys: string[] = [];
  for (const file of testCase.definition.inputs) {
    // JSON strings carry the PEM with escaped line breaks.
    const text = new TextDecoder()
      .decode(readCaseInput(testCase, file))
      .replaceAll("\\n", "\n");
    for (const match of text.matchAll(PEM)) {
      // Legacy encrypted PEM (Proc-Type) holds no readable secret.
      if (!match[0].includes("ENCRYPTED")) {
        keys.push(match[0]);
      }
    }
  }
  return keys;
}

/** The forms in which a secret could leak. */
function forms(bytes: Uint8Array): string[] {
  const buffer = Buffer.from(bytes);
  return [
    buffer.toString("hex"),
    buffer.toString("base64"),
    buffer.toString("base64url"),
  ];
}

/**
 * ML-DSA (S-10-9): the seed and the expanded key inside the PKCS#8
 * privateKey, whichever the key holds. Node exports no PKCS#8 for keys
 * without a seed, so they come from the file itself.
 */
function mlDsaSecrets(der: Uint8Array): Uint8Array[] {
  const privateKey = readNode(der).children[2];
  if (privateKey === undefined) {
    return [];
  }
  const inner = content(der, privateKey);
  const node = readNode(inner);
  return node.children.length > 0
    ? node.children.map((child) => content(inner, child))
    : [content(inner, node)];
}

function secrets(pem: string): string[] {
  const original = new Uint8Array(
    Buffer.from(
      pem.replace(/-----[^-]+-----/gu, "").replace(/\s+/gu, ""),
      "base64",
    ),
  );
  let key: ReturnType<typeof createPrivateKey> | null;
  try {
    key = createPrivateKey(pem);
  } catch {
    key = null; // e.g. an ML-DSA key whose seed and expanded key disagree
  }
  if (key === null || key.asymmetricKeyType?.startsWith("ml-dsa")) {
    return [original, ...mlDsaSecrets(original)].flatMap(forms);
  }
  const der = new Uint8Array(key.export({ type: "pkcs8", format: "der" }));
  const jwk = key.export({ format: "jwk" });
  const values = [jwk.d, jwk.p, jwk.q, jwk.dp, jwk.dq, jwk.qi]
    .filter((value): value is string => value !== undefined)
    .map((value) => new Uint8Array(Buffer.from(value, "base64url")));
  return [der, original, ...values].flatMap(forms);
}

/** The snapshot as text, with byte arrays written as hex and Base64. */
function serialise(value: unknown): string {
  const replacer =
    (encoding: "hex" | "base64") => (_key: string, entry: unknown) =>
      entry instanceof Uint8Array
        ? Buffer.from(entry).toString(encoding)
        : entry;
  return [
    JSON.stringify(value, replacer("hex")),
    JSON.stringify(value, replacer("base64")),
  ].join("\n");
}

const cases = loadCases()
  .map((testCase) => ({ testCase, keys: privateKeys(testCase) }))
  .filter(({ keys }) => keys.length > 0);

describe("no private key bytes in a snapshot", () => {
  test("the corpus has cases with private keys", () => {
    expect(cases.length).toBeGreaterThan(10);
  });

  test.each(cases.map((entry) => [entry.testCase.name, entry] as const))(
    "%s",
    async (_name, { testCase, keys }) => {
      const { definition } = testCase;
      const engine = createEngine({
        crypto: globalThis.crypto,
        now: () => new Date(definition.validationTime),
      });
      const snapshot = await engine.addInputs(
        definition.inputs.map((file) => ({
          name: file,
          kind: "file" as const,
          bytes: readCaseInput(testCase, file),
        })),
      );
      // As many keys as the case expects; none where a key is unreadable.
      expect(
        snapshot.objects.filter((object) => object.kind === "private-key")
          .length,
      ).toBe(definition.expect.objects?.privateKey ?? 0);
      const text = serialise(snapshot);
      for (const secret of keys.flatMap(secrets)) {
        // Short values (CRT parts of tiny keys) could match by chance.
        if (secret.length >= 32) {
          expect(text.includes(secret)).toBe(false);
        }
      }
    },
  );
});
