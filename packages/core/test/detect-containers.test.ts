// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { formatPath, walkJson } from "../src/detect/json.ts";
import { scanPem } from "../src/detect/pem.ts";
import { readPkcs7 } from "../src/detect/pkcs7.ts";
import { identifyDer } from "../src/detect/sniff.ts";
import {
  vaultDataPath,
  vaultRoleAt,
  vaultRoleOf,
  vaultTableRows,
} from "../src/detect/vault.ts";

const fixture = (name: string): Uint8Array =>
  new Uint8Array(readFileSync(join(import.meta.dirname, "fixtures/der", name)));
const certificate = fixture("certificate.der");
const pemBody = (
  Buffer.from(certificate)
    .toString("base64")
    .match(/.{1,64}/gu) ?? []
).join("\n");
const pem = `-----BEGIN CERTIFICATE-----\n${pemBody}\n-----END CERTIFICATE-----`;

describe("JSON walker", () => {
  test("visits every string with its path, in document order", () => {
    const walk = walkJson(
      JSON.stringify({ data: { ca_chain: ["a", "b"], "tls.crt": "c" }, n: 1 }),
    );
    expect(
      walk.ok && walk.strings.map((entry) => [entry.path, entry.value]),
    ).toEqual([
      ["data.ca_chain[0]", "a"],
      ["data.ca_chain[1]", "b"],
      ['data["tls.crt"]', "c"],
    ]);
  });

  test("stops at the depth limit and survives hostile nesting", () => {
    const deep = `${"[".repeat(100)}"x"${"]".repeat(100)}`;
    const walk = walkJson(deep, 64);
    expect(walk).toMatchObject({ ok: true, tooDeep: true, strings: [] });
  });

  test("is not fooled by text that only starts like JSON", () => {
    expect(walkJson("{ not json")).toEqual({ ok: false });
    expect(walkJson(pem)).toEqual({ ok: false });
    expect(formatPath([])).toBe("$");
  });
});

describe("Vault adapter", () => {
  const response = {
    request_id: "1",
    data: {
      certificate: pem,
      issuing_ca: pem,
      ca_chain: [pem],
      private_key: "-----BEGIN RSA PRIVATE KEY-----\n…",
      private_key_type: "rsa",
      serial_number: "3f:9a",
    },
  };

  test("recognises the CLI and API wrapper and a bare response", () => {
    expect(vaultDataPath(response)).toEqual(["data"]);
    expect(vaultDataPath(response.data)).toEqual([]);
    expect(vaultDataPath({ data: { certificate: pem } })).toBeNull();
    expect(vaultDataPath({ certificate: pem, name: "x" })).toBeNull();
  });

  test("names roles from the path", () => {
    expect(vaultRoleOf(["data"], ["data", "ca_chain", 0])).toBe("ca_chain");
    expect(vaultRoleOf(["data"], ["data", "private_key"])).toBe("private_key");
    expect(vaultRoleOf(["data"], ["data", "serial_number"])).toBeUndefined();
    expect(vaultRoleOf([], ["issuing_ca"])).toBe("issuing_ca");
  });

  test("reads the CLI table: first PEM line next to the field name", () => {
    const flat = pemBody.split("\n");
    const table = [
      "Key                 Value",
      "---                 -----",
      `ca_chain            [${pem.split("\n")[0] ?? ""}`,
      ...flat,
      `-----END CERTIFICATE----- ${pem.split("\n")[0] ?? ""}`,
      ...flat,
      "-----END CERTIFICATE-----]",
      `certificate         ${pem}`,
      "expiration          1798761600",
      "private_key_type    rsa",
      "serial_number       3f:9a",
    ].join("\n");
    const rows = vaultTableRows(table);
    expect(rows?.map((row) => row.field)).toEqual([
      "ca_chain",
      "certificate",
      "expiration",
      "private_key_type",
      "serial_number",
    ]);
    const blocks = scanPem(table).blocks;
    expect(blocks).toHaveLength(3);
    expect(
      blocks.every((block) => block.result.ok && block.repairs.length === 0),
    ).toBe(true);
    expect(
      blocks.map((block) => rows && vaultRoleAt(rows, block.start)),
    ).toEqual(["ca_chain", "ca_chain", "certificate"]);
  });

  test("reads a table copied from a terminal, with Vault's warnings on top", () => {
    // The CLI writes warnings to stderr; a terminal shows them above the table.
    const table = [
      "WARNING! The following warnings were returned from Vault:",
      "",
      "  * This mount hasn't configured any authority information access (AIA)",
      "  fields; this may make it harder for systems to find missing certificates",
      "  in the chain or to validate revocation status of certificates.",
      "",
      "Key            Value",
      "---            -----",
      `certificate    ${pem}`,
      "serial_number  3f:9a",
    ].join("\n");
    const rows = vaultTableRows(table);
    expect(rows?.map((row) => row.field)).toEqual([
      "certificate",
      "serial_number",
    ]);
    const [block] = scanPem(table).blocks;
    expect(block && rows && vaultRoleAt(rows, block.start)).toBe("certificate");
  });

  test("does not mistake other text for a table", () => {
    expect(vaultTableRows(pem)).toBeNull();
  });
});

describe("PKCS#7 container", () => {
  test("hands out the certificates of a SignedData", () => {
    const bytes = fixture("pkcs7.der");
    const identified = identifyDer(bytes);
    if (identified.type.kind !== "pkcs7") {
      throw new Error("expected PKCS#7");
    }
    const content = readPkcs7(
      bytes,
      identified.root,
      identified.type.contentType,
    );
    expect(content).toEqual({
      ok: true,
      certificates: [certificate],
      extra: [],
    });
  });

  test("reports CRLs inside", () => {
    const bytes = fixture("pkcs7-with-crl.der");
    const identified = identifyDer(bytes);
    if (identified.type.kind !== "pkcs7") {
      throw new Error("expected PKCS#7");
    }
    const content = readPkcs7(
      bytes,
      identified.root,
      identified.type.contentType,
    );
    expect(content).toMatchObject({ ok: true, extra: ["crl"] });
  });

  test("an empty eContent is no signed content", () => {
    // ContentInfo { signedData, [0] SignedData { 1, {}, { data, [0] OCTET STRING '' }, {} } }
    const hex =
      "3025" +
      "06092a864886f70d010702" +
      "a018" +
      "3016" +
      "020101" +
      "3100" +
      "300f" +
      "06092a864886f70d010701" +
      "a002" +
      "0400" +
      "3100";
    const bytes = Uint8Array.from(hex.match(/../gu) ?? [], (pair) =>
      Number.parseInt(pair, 16),
    );
    const identified = identifyDer(bytes);
    if (identified.type.kind !== "pkcs7") {
      throw new Error("expected PKCS#7");
    }
    expect(
      readPkcs7(bytes, identified.root, identified.type.contentType),
    ).toEqual({
      ok: true,
      certificates: [],
      extra: [],
    });
  });

  test("refuses other content types", () => {
    const bytes = fixture("pkcs7.der");
    const identified = identifyDer(bytes);
    expect(readPkcs7(bytes, identified.root, "1.2.840.113549.1.7.1")).toEqual({
      ok: false,
    });
  });
});
