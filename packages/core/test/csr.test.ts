// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "vitest";
import { ecdsaDer, csrFileBase } from "../src/csr/build.ts";
import { csrConfig, escapeConfigValue } from "../src/csr/config.ts";
import { sectionNumberLength, sourceParts } from "../src/findings/links.ts";
import {
  createEngine,
  type CertificateObject,
  type Snapshot,
} from "../src/index.ts";
import { loadCases, readCaseInput, type LoadedCase } from "./corpus.ts";

async function analyse(testCase: LoadedCase) {
  const { definition } = testCase;
  const engine = createEngine({
    crypto: globalThis.crypto,
    now: () => new Date(definition.validationTime),
  });
  await engine.setValidationTime(definition.validationTime);
  const snapshot = await engine.addInputs(
    definition.inputs.map((file) => ({
      name: file,
      kind: "file" as const,
      bytes: readCaseInput(testCase, file),
    })),
  );
  return { engine, snapshot };
}

const certificates = (snapshot: Snapshot): CertificateObject[] =>
  snapshot.objects.filter(
    (object): object is CertificateObject =>
      object.kind === "certificate" && !("parseError" in object),
  );

/** Cases with a certificate whose private key is in the same case. */
const pairs = (
  await Promise.all(
    loadCases().map(async (testCase) => {
      const { snapshot } = await analyse(testCase);
      const keys = new Set(
        snapshot.objects.flatMap((object) =>
          object.kind === "private-key" && object.publicKey !== null
            ? [object.publicKey.spkiSha256]
            : [],
        ),
      );
      return certificates(snapshot)
        .filter((certificate) => keys.has(certificate.publicKey.spkiSha256))
        .map((certificate) => ({ testCase, id: certificate.id }));
    }),
  )
).flat();

describe("CSR from a certificate", () => {
  test("the corpus has certificates with their keys", () => {
    expect(pairs.length).toBeGreaterThan(15);
  });

  test.each(
    pairs.map(
      (pair) =>
        [`${pair.testCase.name} ${pair.id.slice(7, 19)}`, pair] as const,
    ),
  )("%s: the CSR verifies and matches the certificate", async (_name, pair) => {
    const { engine, snapshot } = await analyse(pair.testCase);
    const certificate = certificates(snapshot).find(
      (entry) => entry.id === pair.id,
    );
    const result = await engine.extractCsr(pair.id);
    if (result.kind !== "csr") {
      // Keys the browser cannot import fall back to the configuration.
      expect(result.kind).toBe("config");
      return;
    }
    expect(result.pem).toMatch(/^-----BEGIN CERTIFICATE REQUEST-----\n/u);
    // Load the CSR next to the certificate: own signature check and comparison.
    const check = createEngine({ crypto: globalThis.crypto });
    const both = await check.addInputs([
      {
        name: "certificate.der",
        kind: "file",
        bytes: certificate?.der ?? new Uint8Array(),
      },
      {
        name: "request.csr",
        kind: "paste",
        bytes: new TextEncoder().encode(result.pem),
      },
    ]);
    expect(
      both.findings
        .map((finding) => finding.code)
        .filter(
          (code) => code.startsWith("SIG.CSR") || code.startsWith("MATCH."),
        ),
    ).toEqual([]);
    const comparison = both.comparisons.find(
      (entry) => entry.kind === "csr-certificate",
    );
    expect(comparison).toMatchObject({
      sameKey: true,
      subject: "same",
      subjectAltNames: { missing: [], added: [] },
    });
    expect(
      comparison?.extensions?.every((entry) => entry.status === "kept"),
    ).toBe(true);
    const csr = both.objects.find((object) => object.kind === "csr");
    expect(csr && "subject" in csr ? csr.subject.der : null).toEqual(
      certificate?.subject.der,
    );
  });

  test("a certificate without its key gets a configuration", async () => {
    const testCase = loadCases().find(
      (entry) => entry.name === "broken/csr-mismatch",
    );
    if (testCase === undefined) {
      throw new Error("missing case");
    }
    const engine = createEngine({ crypto: globalThis.crypto });
    const snapshot = await engine.addInputs([
      {
        name: "chain.pem",
        kind: "file",
        bytes: readCaseInput(testCase, "chain.pem"),
      },
    ]);
    const leaf = certificates(snapshot).find((entry) =>
      entry.subject.display.includes("mismatch.example.test"),
    );
    if (leaf === undefined) {
      throw new Error("missing leaf");
    }
    const result = await engine.extractCsr(leaf.id);
    expect(result.kind).toBe("config");
    if (result.kind !== "config" || !result.config.ok) {
      throw new Error("no configuration");
    }
    expect(result.reason).toBe("no-key");
    expect(result.config.fileBase).toBe("mismatch.example.test");
    expect(result.config.command).toBe(
      "openssl req -new -key mismatch.example.test.key -config mismatch.example.test.cnf -out mismatch.example.test.csr",
    );
    expect(result.config.config).toContain(
      "[dn]\nO = PKI Inspector Tests\nCN = mismatch.example.test\n",
    );
    expect(result.config.config).toContain(
      "DNS.1 = mismatch.example.test\nDNS.2 = api-internal.example.test",
    );
    expect(result.config.config).toContain(
      "extendedKeyUsage = serverAuth, clientAuth",
    );
    expect(result.config.config).toContain(
      "keyUsage = critical, digitalSignature",
    );
    expect(result.config.config).toContain(
      "basicConstraints = critical, CA:FALSE",
    );
    expect(result.extensions).toEqual([
      "2.5.29.19",
      "2.5.29.15",
      "2.5.29.17",
      "2.5.29.37",
    ]);
  });

  test("names of every kind reach the configuration (S-07-4)", async () => {
    const testCase = loadCases().find(
      (entry) => entry.name === "formats/names-csr-config",
    );
    if (testCase === undefined) {
      throw new Error("missing case");
    }
    const { engine, snapshot } = await analyse(testCase);
    const leaf = certificates(snapshot).find((entry) =>
      entry.subject.display.startsWith("CN=names.example.test"),
    );
    if (leaf === undefined) {
      throw new Error("missing leaf");
    }
    const result = await engine.extractCsr(leaf.id);
    if (result.kind !== "config" || !result.config.ok) {
      throw new Error("no configuration");
    }
    const { config, notes } = result.config;
    expect([...notes].sort()).toEqual([
      "custom-attribute",
      "multi-valued-rdn",
      "string-types",
    ]);
    expect(config).toContain(
      "oid_section = new_oids\n\n[new_oids]\nattribute1 = 1.3.6.1.4.1.55555.2",
    );
    expect(config).toContain("O = PKI Inspector Tests \\#1\\; \\$HOME");
    expect(config).toContain("OU = Ops\nL = Berlin\nattribute1 = custom value");
    for (const line of [
      "email.1 = pki@names.example.test",
      "URI.1 = https://names.example.test/a?b=1\\#c",
      "IP.1 = 10.0.0.7",
      "IP.2 = 2001:db8:0:0:0:0:0:7",
      "RID.1 = 1.3.6.1.4.1.55555.3",
      "dirName.1 = dir_sect1",
      "otherName.1 = 1.3.6.1.4.1.311.20.2.3;UTF8:user@names.example.test",
      "[dir_sect1]\nO = PKI Inspector Tests\nCN = Directory Name",
    ]) {
      expect(config).toContain(line);
    }
  });

  test("config values are escaped; control characters are refused", () => {
    expect(escapeConfigValue("a#b;c$d\"e\\f'g")).toBe(
      "a\\#b\\;c\\$d\\\"e\\\\f\\'g",
    );
    expect(() => escapeConfigValue("a\nb")).toThrow();
  });

  test("every certificate of the corpus gets a configuration or a reason", async () => {
    for (const testCase of loadCases()) {
      const { snapshot } = await analyse(testCase);
      for (const certificate of certificates(snapshot)) {
        const result = csrConfig(certificate);
        if (result.ok) {
          expect(result.config).toMatch(/\[req\]\nprompt = no/u);
          expect(result.fileBase).toMatch(/^[A-Za-z0-9._-]+$/u);
        } else {
          expect(result.reason).toBe("control-characters");
        }
      }
    }
  });

  test("file names come from the CN, cleaned", () => {
    const named = (cn: string) =>
      ({
        subject: {
          rdns: [[{ type: "2.5.4.3", value: cn, stringType: "UTF8String" }]],
        },
      }) as unknown as CertificateObject;
    expect(csrFileBase(named("*.example.com"))).toBe("wildcard.example.com");
    expect(csrFileBase(named("a b/../c"))).toBe("a-b-..-c");
    expect(csrFileBase(named("$(rm)"))).toBe("rm");
    expect(csrFileBase(named(""))).toBe("request");
  });

  test("ECDSA signatures become minimal DER integers", () => {
    const raw = new Uint8Array(64);
    raw[0] = 0x80;
    raw[63] = 0x01;
    const der = ecdsaDer(raw);
    // SEQUENCE { INTEGER 00 80 00…, INTEGER 01 }
    expect(Array.from(der.subarray(0, 4))).toEqual([0x30, 0x26, 0x02, 0x21]);
    expect(Array.from(der.subarray(-3))).toEqual([0x02, 0x01, 0x01]);
  });
});

describe("source links", () => {
  test("RFC sections link to rfc-editor.org, extras stay text", () => {
    expect(
      sourceParts({
        kind: "rfc",
        document: "RFC 5280",
        section: "6.1.3 (a)(1)",
      }),
    ).toEqual([
      {
        kind: "link",
        text: "RFC 5280, 6.1.3",
        href: "https://www.rfc-editor.org/rfc/rfc5280.html#section-6.1.3",
        document: "RFC 5280",
        section: "6.1.3",
      },
      { kind: "text", text: " (a)(1)" },
    ]);
  });

  test("section numbers are cut off in one pass, even for hostile input", () => {
    expect(sectionNumberLength("6.1.3 (a)(1)")).toBe(5);
    expect(sectionNumberLength("4.2.")).toBe(3);
    expect(sectionNumberLength("x1")).toBe(0);
    const hostile = `9${".9".repeat(50_000)}!`;
    const started = performance.now();
    expect(sectionNumberLength(hostile)).toBe(hostile.length - 1);
    expect(performance.now() - started).toBeLessThan(100);
  });

  test("several sections, whole documents and X.690", () => {
    const several = sourceParts({
      kind: "rfc",
      document: "RFC 2986",
      section: "3 and 4.2",
    });
    expect(several.map((part) => part.text)).toEqual([
      "RFC 2986, 3",
      " and ",
      "4.2",
    ]);
    expect(sourceParts({ kind: "rfc", document: "RFC 4158" })).toEqual([
      {
        kind: "link",
        text: "RFC 4158",
        href: "https://www.rfc-editor.org/rfc/rfc4158.html",
        document: "RFC 4158",
      },
    ]);
    expect(sourceParts({ kind: "rfc", document: "X.690" })[0]).toMatchObject({
      href: "https://www.itu.int/rec/T-REC-X.690",
    });
    expect(
      sourceParts({
        kind: "cabf",
        document: "Baseline Requirements",
        section: "7.1",
      }),
    ).toEqual([{ kind: "text", text: "Baseline Requirements, 7.1" }]);
  });
});
