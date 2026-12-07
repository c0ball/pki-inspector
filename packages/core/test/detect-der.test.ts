// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import {
  DerError,
  readNode,
  readOid,
  readSmallInteger,
} from "../src/detect/der.ts";
import { identifyDer } from "../src/detect/sniff.ts";

const fixture = (name: string): Uint8Array =>
  new Uint8Array(readFileSync(join(import.meta.dirname, "fixtures/der", name)));

const hex = (text: string): Uint8Array =>
  Uint8Array.from(text.match(/../gu) ?? [], (pair) =>
    Number.parseInt(pair, 16),
  );

function reason(action: () => unknown): string {
  try {
    action();
  } catch (error) {
    if (error instanceof DerError) {
      return error.reason;
    }
    throw error;
  }
  return "no error";
}

describe("DER reader", () => {
  test("reads nested nodes with byte positions", () => {
    // SEQUENCE { INTEGER 5, SEQUENCE { NULL } }
    const node = readNode(hex("300702010530020500"));
    expect(node.children).toHaveLength(2);
    const [integer, inner] = node.children;
    expect(integer).toMatchObject({ start: 2, contentStart: 4, end: 5 });
    if (integer === undefined) {
      throw new Error("expected an INTEGER");
    }
    expect(readSmallInteger(hex("300702010530020500"), integer)).toBe(5);
    expect(inner?.children[0]).toMatchObject({ tagNumber: 5, end: 9 });
  });

  test("reads long lengths and high tag numbers", () => {
    const long = new Uint8Array(4 + 300);
    long.set([0x04, 0x82, 0x01, 0x2c]);
    expect(readNode(long)).toMatchObject({ contentStart: 4, end: 304 });
    // [APPLICATION 200] primitive, empty
    expect(readNode(hex("5f814800"))).toMatchObject({
      tagClass: "application",
      tagNumber: 200,
    });
  });

  test("accepts indefinite lengths on constructed nodes only", () => {
    const node = readNode(hex("30800201010000"));
    expect(node).toMatchObject({ indefinite: true, end: 7 });
    expect(reason(() => readNode(hex("0480000000")))).toBe("der-invalid");
  });

  test("reports truncated input instead of reading past the end", () => {
    expect(reason(() => readNode(hex("3005020101")))).toBe("der-truncated");
    expect(reason(() => readNode(hex("30")))).toBe("der-truncated");
    expect(reason(() => readNode(hex("0482ff")))).toBe("der-truncated");
    expect(reason(() => readNode(new Uint8Array()))).toBe("der-truncated");
    const cut = fixture("certificate.der").subarray(0, 200);
    expect(reason(() => identifyDer(cut))).toBe("der-truncated");
  });

  test("rejects absurd length fields", () => {
    expect(reason(() => readNode(hex("0485ffffffffff")))).toBe("der-invalid");
  });

  test("stops at the nesting limit", () => {
    const depth = 40;
    const bytes = new Uint8Array(depth * 2 + 2);
    for (let index = 0; index < depth; index += 1) {
      bytes[index * 2] = 0x30;
      bytes[index * 2 + 1] = (depth - index - 1) * 2 + 2;
    }
    bytes.set([0x05, 0x00], depth * 2);
    expect(reason(() => readNode(bytes))).toBe("der-too-deep");
    expect(() =>
      readNode(bytes, 0, { maxDepth: 64, maxNodes: 1000 }),
    ).not.toThrow();
  });

  test("decodes object identifiers and refuses malformed ones", () => {
    // 1.2.840.113549.1.1.1
    const rsa = hex("06092a864886f70d010101");
    expect(readOid(rsa, readNode(rsa))).toBe("1.2.840.113549.1.1.1");
    const ed = hex("06032b6570");
    expect(readOid(ed, readNode(ed))).toBe("1.3.101.112");
    const unfinished = hex("06022a86");
    expect(readOid(unfinished, readNode(unfinished))).toBeNull();
  });
});

describe("DER type detection", () => {
  test.each([
    ["certificate.der", { kind: "certificate" }],
    ["csr.der", { kind: "csr" }],
    ["crl.der", { kind: "crl" }],
    ["pkcs7.der", { kind: "pkcs7", contentType: "1.2.840.113549.1.7.2" }],
    [
      "pkcs7-with-crl.der",
      { kind: "pkcs7", contentType: "1.2.840.113549.1.7.2" },
    ],
    ["pkcs12.der", { kind: "pkcs12" }],
    ["pkcs8-ec.der", { kind: "private-key", format: "pkcs8" }],
    ["pkcs8-ed25519.der", { kind: "private-key", format: "pkcs8" }],
    ["pkcs1-rsa.der", { kind: "private-key", format: "pkcs1" }],
    ["sec1-ec.der", { kind: "private-key", format: "sec1" }],
    ["pkcs8-encrypted.der", { kind: "private-key", format: "pkcs8-encrypted" }],
    ["spki-ec.der", { kind: "public-key" }],
    ["pkcs1-rsa-public.der", { kind: "public-key" }],
  ])("%s", (name, type) => {
    const result = identifyDer(fixture(name));
    expect(result.type).toEqual(type);
    expect(result.trailing).toBe(0);
  });

  test("reports bytes after the structure, e.g. OpenSSL trust data", () => {
    const certificate = fixture("certificate.der");
    const trusted = new Uint8Array(certificate.length + 4);
    trusted.set(certificate);
    trusted.set([0x30, 0x02, 0x05, 0x00], certificate.length);
    const result = identifyDer(trusted);
    expect(result.type.kind).toBe("certificate");
    expect(result.trailing).toBe(4);
  });

  test("calls other well-formed DER unknown", () => {
    expect(identifyDer(hex("020105")).type.kind).toBe("unknown");
    expect(identifyDer(hex("3003020105")).type.kind).toBe("unknown");
  });
});
