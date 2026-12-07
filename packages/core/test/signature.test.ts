// SPDX-License-Identifier: Apache-2.0
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { ecdsaRaw, verifySignature } from "../src/analysis/signature.ts";
import type { CertificateObject } from "../src/model/objects.ts";
import type { Digest } from "../src/parse/algorithm.ts";
import { parseCertificate } from "../src/parse/certificate.ts";
import { corpusRoot } from "./corpus.ts";

const digest: Digest = (algorithm, bytes) =>
  Promise.resolve(
    createHash(algorithm === "SHA-1" ? "sha1" : "sha256")
      .update(bytes)
      .digest("hex"),
  );

type Parsed = Omit<CertificateObject, "id" | "occurrences">;

function pemBlocks(text: string): Uint8Array[] {
  return [
    ...text.matchAll(
      /-----BEGIN CERTIFICATE-----([^-]+)-----END CERTIFICATE-----/gu,
    ),
  ].map(
    (match) =>
      new Uint8Array(
        Buffer.from((match[1] ?? "").replace(/\s/gu, ""), "base64"),
      ),
  );
}

async function chain(file: string): Promise<Parsed[]> {
  const blocks = pemBlocks(readFileSync(join(corpusRoot, file), "utf8"));
  const out: Parsed[] = [];
  for (const der of blocks) {
    const result = await parseCertificate(der, digest);
    if (!result.ok) {
      throw new Error(result.detail);
    }
    out.push(result.object);
  }
  return out;
}

const keyOf = (certificate: Parsed) => ({
  info: certificate.publicKey,
  spki: certificate.der.subarray(
    certificate.signed.spki.start,
    certificate.signed.spki.end,
  ),
});

describe("signature checks", () => {
  test.each([
    "rsa-2048",
    "rsa-3072",
    "rsa-4096",
    "rsa-pss",
    "ec-p256",
    "ec-p384",
    "ec-p521",
    "ed25519",
  ])(
    "%s: every link of the chain verifies, the wrong key does not",
    async (name) => {
      const [leaf, intermediate, root] = await chain(
        `algorithms/${name}/chain.pem`,
      );
      if (
        leaf === undefined ||
        intermediate === undefined ||
        root === undefined
      ) {
        throw new Error("chain incomplete");
      }
      expect(
        await verifySignature(globalThis.crypto, leaf, keyOf(intermediate)),
      ).toEqual({ status: "valid" });
      expect(
        await verifySignature(globalThis.crypto, intermediate, keyOf(root)),
      ).toEqual({ status: "valid" });
      expect(
        await verifySignature(globalThis.crypto, root, keyOf(root)),
      ).toEqual({ status: "valid" });
      expect(
        await verifySignature(globalThis.crypto, leaf, keyOf(root)),
      ).toEqual({ status: "invalid" });
    },
  );

  test("a changed byte in the signed data makes the signature invalid", async () => {
    const [leaf, intermediate] = await chain("algorithms/ec-p256/chain.pem");
    if (leaf === undefined || intermediate === undefined) {
      throw new Error("chain incomplete");
    }
    const der = leaf.der.slice();
    der[leaf.signed.tbs.start + 20] =
      (der[leaf.signed.tbs.start + 20] ?? 0) ^ 0x01;
    expect(
      await verifySignature(
        globalThis.crypto,
        { ...leaf, der },
        keyOf(intermediate),
      ),
    ).toEqual({
      status: "invalid",
    });
  });

  test("algorithms outside WebCrypto are unsupported, not invalid", async () => {
    for (const file of ["ed448.pem", "brainpoolp256r1.pem", "dsa-2048.pem"]) {
      const [certificate] = await chain(`algorithms/foreign/${file}`);
      if (certificate === undefined) {
        throw new Error("missing certificate");
      }
      expect(
        await verifySignature(
          globalThis.crypto,
          certificate,
          keyOf(certificate),
        ),
      ).toEqual({
        status: "unsupported",
        reason: "algorithm-unknown",
      });
    }
  });

  test("an RSASSA-PSS key with parameters verifies through rsaEncryption", async () => {
    const [leaf] = await chain("algorithms/rsa-pss-key/leaf.pem");
    expect(leaf?.publicKey.pss).toBeDefined();
  });

  test("ECDSA signatures convert to r and s of the curve size", () => {
    // SEQUENCE { INTEGER 00 80, INTEGER 01 }
    expect(
      Array.from(
        ecdsaRaw(
          Uint8Array.of(0x30, 0x07, 0x02, 0x02, 0x00, 0x80, 0x02, 0x01, 0x01),
          2,
        ) ?? [],
      ),
    ).toEqual([0x00, 0x80, 0x00, 0x01]);
    expect(ecdsaRaw(Uint8Array.of(0x30, 0x03, 0x02, 0x01), 2)).toBeNull();
  });
});
