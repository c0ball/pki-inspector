// SPDX-License-Identifier: Apache-2.0
import { createPrivateKey, generateKeyPairSync } from "node:crypto";
import { describe, expect, test } from "vitest";
import {
  encodeLength,
  encodeTlv,
  hasEmbeddedEcPublicKey,
  readTlv,
  stripEcPublicKey,
  TAG,
} from "./der.ts";

describe("DER helpers", () => {
  test("encodes short and long lengths", () => {
    expect([...encodeLength(5)]).toEqual([5]);
    expect([...encodeLength(200)]).toEqual([0x81, 200]);
    expect([...encodeLength(1000)]).toEqual([0x82, 0x03, 0xe8]);
  });

  test("reads back what it encodes", () => {
    const content = new Uint8Array(300).fill(7);
    const tlv = readTlv(encodeTlv(TAG.OCTET_STRING, content), 0);
    expect(tlv).toMatchObject({
      tag: TAG.OCTET_STRING,
      length: 300,
      contentStart: 4,
      end: 304,
    });
  });

  test("rejects truncated input", () => {
    expect(() => readTlv(Uint8Array.of(0x30, 0x05, 0x00), 0)).toThrow(
      RangeError,
    );
  });

  test("removes the embedded public key from an EC PKCS#8 key", () => {
    const { privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
    const pkcs8 = new Uint8Array(
      privateKey.export({ format: "der", type: "pkcs8" }),
    );
    expect(hasEmbeddedEcPublicKey(pkcs8)).toBe(true);

    const stripped = stripEcPublicKey(pkcs8);
    expect(hasEmbeddedEcPublicKey(stripped)).toBe(false);

    // OpenSSL derives the public point again, so the key stays the same key.
    const reimported = createPrivateKey({
      key: Buffer.from(stripped),
      format: "der",
      type: "pkcs8",
    });
    expect(reimported.export({ format: "jwk" })).toEqual(
      privateKey.export({ format: "jwk" }),
    );
  });
});
