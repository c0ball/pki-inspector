// SPDX-License-Identifier: Apache-2.0
/**
 * Counter-check of "Extract CSR" with OpenSSL (S-07-8): every CSR the core
 * signs passes `openssl req -verify`, and every configuration it writes lets
 * `openssl req -new` build a CSR with the certificate's properties.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { globSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
  createEngine,
  type CertificateObject,
  type CsrObject,
  type ExtensionInfo,
  type Snapshot,
} from "@pki-inspector/core";
import { afterAll, describe, expect, test } from "vitest";
import { corpusRoot, keyPath } from "./paths.ts";

function opensslAvailable(): boolean {
  try {
    execFileSync("openssl", ["version"], { stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

/**
 * ML-DSA needs OpenSSL 3.5 or newer; the CI runner has 3.0 (S-10-5). There
 * the ML-DSA CSRs skip `openssl req -verify`; locally OpenSSL 4.1 checks them.
 */
function opensslKnowsMlDsa(): boolean {
  try {
    return execFileSync("openssl", ["list", "-signature-algorithms"], {
      stdio: "pipe",
      encoding: "utf8",
    }).includes("ML-DSA");
  } catch {
    return false;
  }
}
const mlDsaChecked = opensslKnowsMlDsa();

const work = mkdtempSync(join(tmpdir(), "pki-inspector-csr-"));
afterAll(() => {
  rmSync(work, { recursive: true, force: true });
});

interface Case {
  readonly name: string;
  readonly directory: string;
  readonly inputs: readonly string[];
}

const cases: Case[] = globSync("**/case.json", { cwd: corpusRoot })
  .filter((file) => !file.startsWith("local/"))
  .sort()
  .map((file) => {
    const directory = dirname(join(corpusRoot, file));
    const definition = JSON.parse(
      readFileSync(join(corpusRoot, file), "utf8"),
    ) as {
      inputs: string[];
    };
    return { name: dirname(file), directory, inputs: definition.inputs };
  });

async function analyse(testCase: Case) {
  const engine = createEngine({ crypto: globalThis.crypto });
  const snapshot = await engine.addInputs(
    testCase.inputs.map((file) => ({
      name: file,
      kind: "file" as const,
      bytes: new Uint8Array(readFileSync(join(testCase.directory, file))),
    })),
  );
  return { engine, snapshot };
}

const certificatesOf = (snapshot: Snapshot): CertificateObject[] =>
  snapshot.objects.filter(
    (object): object is CertificateObject =>
      object.kind === "certificate" && !("parseError" in object),
  );

const run = (args: readonly string[]): string =>
  execFileSync("openssl", args, { stdio: "pipe", encoding: "utf8" });

/** The properties a CSR can carry, in a form both sides share. */
function properties(
  subjectRdns: CertificateObject["subject"]["rdns"],
  names: readonly { type: string; value: string }[],
  extensions: readonly ExtensionInfo[],
) {
  const parsed = (oid: string) => {
    const extension = extensions.find((entry) => entry.oid === oid);
    return extension === undefined
      ? null
      : { critical: extension.critical, parsed: extension.parsed };
  };
  return {
    // Multi-valued RDNs become single ones in the configuration (S-07-4).
    subject: subjectRdns
      .flat()
      .map((value) => `${value.type}=${value.value}`)
      .sort(),
    names: names
      .map((name) =>
        name.type === "dns"
          ? `dns:${name.value.toLowerCase()}`
          : `${name.type}:${name.value}`,
      )
      .sort(),
    keyUsage: parsed("2.5.29.15"),
    extKeyUsage: parsed("2.5.29.37"),
    basicConstraints: parsed("2.5.29.19"),
  };
}

describe.skipIf(!opensslAvailable())("Extract CSR against OpenSSL", () => {
  test.each(cases.map((entry) => [entry.name, entry] as const))(
    "%s",
    async (_name, testCase) => {
      const { engine, snapshot } = await analyse(testCase);
      for (const certificate of certificatesOf(snapshot)) {
        const result = await engine.extractCsr(certificate.id);
        const file = join(work, certificate.id.slice(7, 23));
        if (
          result.kind === "csr" &&
          (certificate.publicKey.algorithm !== "ml-dsa" || mlDsaChecked)
        ) {
          writeFileSync(`${file}.csr`, result.pem);
          // Throws unless the self-signature verifies.
          run(["req", "-verify", "-noout", "-in", `${file}.csr`]);
        }
        // The configuration path for every certificate, with a test key.
        const alone = createEngine({ crypto: globalThis.crypto });
        await alone.addInputs([
          { name: "certificate.der", kind: "file", bytes: certificate.der },
        ]);
        const fallback = await alone.extractCsr(certificate.id);
        if (fallback.kind !== "config" || !fallback.config.ok) {
          continue;
        }
        writeFileSync(`${file}.cnf`, fallback.config.config);
        const args = [
          "req",
          "-new",
          "-key",
          keyPath("ec-p256"),
          "-config",
          `${file}.cnf`,
          ...(certificate.subject.rdns.length === 0 ? ["-subj", "/"] : []),
          "-out",
          `${file}.from-config.csr`,
        ];
        if (fallback.config.notes.includes("value-too-long")) {
          // OpenSSL's upper bounds; the dialog says so (S-07-4).
          expect(() => run(args)).toThrow(/string too long/u);
          continue;
        }
        run(args);
        const check = createEngine({ crypto: globalThis.crypto });
        const built = await check.addInputs([
          {
            name: "built.csr",
            kind: "file",
            bytes: new Uint8Array(readFileSync(`${file}.from-config.csr`)),
          },
        ]);
        const csr = built.objects.find(
          (object): object is CsrObject =>
            object.kind === "csr" && !("parseError" in object),
        );
        expect(
          csr,
          `${testCase.name}: CSR from the configuration`,
        ).toBeDefined();
        if (csr === undefined) {
          continue;
        }
        expect(
          properties(
            csr.subject.rdns,
            csr.summary.subjectAltNames,
            csr.requestedExtensions,
          ),
          `${testCase.name}: ${certificate.subject.display}`,
        ).toEqual(
          properties(
            certificate.subject.rdns,
            certificate.summary.subjectAltNames,
            certificate.extensions,
          ),
        );
      }
    },
    30_000,
  );
});
