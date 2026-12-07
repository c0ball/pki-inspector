// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { decodeBase64 } from "../src/detect/base64.ts";
import { scanPem } from "../src/detect/pem.ts";
import { decodeInput } from "../src/detect/text.ts";

const der = new Uint8Array(
  readFileSync(join(import.meta.dirname, "fixtures/der/certificate.der")),
);
const base64 = Buffer.from(der).toString("base64");
const lines = (text: string, width = 64): string[] =>
  text.match(new RegExp(`.{1,${String(width)}}`, "gu")) ?? [];
const pem = (body: string[], label = "CERTIFICATE", eol = "\n"): string =>
  [`-----BEGIN ${label}-----`, ...body, `-----END ${label}-----`, ""].join(eol);

describe("text decoding", () => {
  test("reads UTF-8 and drops its BOM", () => {
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, 0x61, 0xc3, 0xa4]);
    expect(decodeInput(bytes)).toEqual({
      kind: "text",
      text: "aä",
      encoding: "utf-8",
      bom: true,
    });
  });

  test("reads UTF-16 with a byte order mark", () => {
    const le = Buffer.concat([
      Buffer.from([0xff, 0xfe]),
      Buffer.from("PEM", "utf16le"),
    ]);
    expect(decodeInput(new Uint8Array(le))).toMatchObject({
      kind: "text",
      text: "PEM",
      encoding: "utf-16le",
    });
    const be = new Uint8Array([0xfe, 0xff, 0x00, 0x41]);
    expect(decodeInput(be)).toMatchObject({ text: "A", encoding: "utf-16be" });
  });

  test("treats DER and invalid UTF-8 as binary", () => {
    expect(decodeInput(der)).toEqual({ kind: "binary" });
    expect(decodeInput(new Uint8Array([0x61, 0xff]))).toEqual({
      kind: "binary",
    });
    expect(decodeInput(new Uint8Array([0x30, 0x03, 0x02, 0x01, 0x05]))).toEqual(
      {
        kind: "binary",
      },
    );
  });
});

describe("Base64", () => {
  test("decodes and notices missing padding", () => {
    expect(decodeBase64("YWJj")).toMatchObject({
      ok: true,
      paddingAdded: false,
    });
    expect(decodeBase64("YWI")).toMatchObject({ ok: true, paddingAdded: true });
    expect(decodeBase64("YWI=")).toMatchObject({
      ok: true,
      paddingAdded: false,
    });
  });

  test("refuses foreign characters and impossible lengths", () => {
    expect(decodeBase64("YW-j")).toEqual({ ok: false });
    expect(decodeBase64("YWJjZ")).toEqual({ ok: false });
    expect(decodeBase64("YQ===")).toEqual({ ok: false });
  });
});

describe("PEM scanner", () => {
  const block = (text: string) => scanPem(text).blocks[0];

  test("reads a well-formed block without repairs", () => {
    const result = block(pem(lines(base64)));
    expect(result).toMatchObject({
      label: "CERTIFICATE",
      repairs: [],
      lineStart: 1,
    });
    expect(result?.result).toEqual({ ok: true, bytes: der });
  });

  test("CRLF is valid PEM, not a repair", () => {
    expect(block(pem(lines(base64), "CERTIFICATE", "\r\n"))?.repairs).toEqual(
      [],
    );
  });

  test("repairs literal \\n escapes", () => {
    const escaped = pem(lines(base64)).replaceAll("\n", "\\n");
    const result = block(escaped);
    expect(result?.repairs).toEqual(["escaped-newlines"]);
    expect(result?.result).toEqual({ ok: true, bytes: der });
  });

  test("repairs a block without line breaks", () => {
    const flat = `-----BEGIN CERTIFICATE----- ${base64} -----END CERTIFICATE-----`;
    expect(block(flat)?.repairs).toEqual(["missing-line-breaks"]);
  });

  test("repairs indentation and wrong line lengths", () => {
    expect(
      block(pem(lines(base64).map((line) => `    ${line}`)))?.repairs,
    ).toEqual(["whitespace"]);
    expect(block(pem(lines(base64, 76)))?.repairs).toEqual(["line-length"]);
  });

  test("repairs missing padding", () => {
    const unpadded = base64.replace(/=+$/u, "");
    if (unpadded === base64) {
      return; // this fixture needs no padding
    }
    expect(block(pem(lines(unpadded)))?.repairs).toContain("padding");
  });

  test("ignores text around blocks without calling it a repair", () => {
    const text = `subject=CN = Fixture\nissuer=CN = Fixture\n${pem(lines(base64))}Verify return code: 0\n`;
    const scan = scanPem(text);
    expect(scan.blocks[0]?.repairs).toEqual([]);
    expect(scan.blocks[0]?.lineStart).toBe(3);
    expect(scan.outside).toContain("Verify return code");
  });

  test("reads the Vault CLI list format", () => {
    const one = lines(base64).join("\n");
    const text = `ca_chain    [-----BEGIN CERTIFICATE-----\n${one}\n-----END CERTIFICATE----- -----BEGIN CERTIFICATE-----\n${one}\n-----END CERTIFICATE-----]`;
    const scan = scanPem(text);
    expect(scan.blocks).toHaveLength(2);
    expect(scan.blocks.every((entry) => entry.repairs.length === 0)).toBe(true);
    expect(scan.blocks.every((entry) => entry.result.ok)).toBe(true);
    expect(scan.outside).toBe("ca_chain");
  });

  test("reads RFC 1421 headers of encrypted keys", () => {
    const text = pem(
      [
        "Proc-Type: 4,ENCRYPTED",
        "DEK-Info: AES-128-CBC,0011",
        "",
        ...lines(base64),
      ],
      "RSA PRIVATE KEY",
    );
    expect(block(text)?.headers).toEqual({
      "Proc-Type": "4,ENCRYPTED",
      "DEK-Info": "AES-128-CBC,0011",
    });
  });

  test("reports a missing END and invalid Base64", () => {
    const missing = scanPem(
      `-----BEGIN CERTIFICATE-----\n${base64}\n${pem(lines(base64))}`,
    );
    expect(missing.blocks.map((entry) => entry.result.ok)).toEqual([
      false,
      true,
    ]);
    expect(missing.blocks[0]?.result).toEqual({
      ok: false,
      reason: "pem-end-missing",
    });
    expect(block(pem(["not*base64"]))?.result).toEqual({
      ok: false,
      reason: "base64-invalid",
    });
  });

  test("stops after the block limit", () => {
    const many = pem(lines(base64)).repeat(5);
    const scan = scanPem(many, 3);
    expect(scan.blocks).toHaveLength(3);
    expect(scan.truncated).toBe(true);
  });
});
