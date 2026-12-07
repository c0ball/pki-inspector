// SPDX-License-Identifier: Apache-2.0
/**
 * Writes `expect.certificates` into corpus cases (S-03-9): for every
 * certificate in a case, the values OpenSSL reads from its DER. The corpus
 * test compares them with the own parser. The DER comes from the engine's
 * snapshot (detection, sprint 2); every value comes from OpenSSL.
 *
 * Usage: node src/crosscheck.ts [case directory relative to corpus/ …]
 * Without arguments it updates every case outside corpus/local.
 */
import { execFileSync } from "node:child_process";
import {
  globSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { createEngine } from "@pki-inspector/core";
import { corpusRoot } from "./paths.ts";

interface CaseFile {
  readonly inputs: readonly string[];
  readonly validationTime: string;
  openssl?: string;
  readonly expect: { certificates?: unknown[] } & Record<string, unknown>;
}

export interface OpensslFacts {
  readonly sha256: string;
  readonly sha1: string;
  readonly serial: string;
  readonly subject: string;
  readonly issuer: string;
  readonly sans: readonly string[];
  readonly notBefore: string;
  readonly notAfter: string;
}

const work = mkdtempSync(join(tmpdir(), "crosscheck-"));

function openssl(args: readonly string[]): string {
  return execFileSync("openssl", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

export const opensslVersion = (): string => openssl(["version"]).trim();

const fingerprint = (line: string | undefined): string =>
  (line?.split("=")[1] ?? "").replaceAll(":", "").toLowerCase();

const isoDate = (line: string | undefined): string =>
  (line?.slice(line.indexOf("=") + 1) ?? "").replace(" ", "T");

/** The values of one certificate as OpenSSL prints them. */
export function opensslFacts(der: Uint8Array): OpensslFacts {
  const file = join(work, "certificate.der");
  writeFileSync(file, der);
  const base = ["x509", "-inform", "DER", "-in", file, "-noout"];
  const text = openssl([
    ...base,
    "-nameopt",
    "RFC2253,-esc_msb",
    "-dateopt",
    "iso_8601",
    "-serial",
    "-subject",
    "-issuer",
    "-startdate",
    "-enddate",
    "-fingerprint",
    "-sha256",
  ]);
  // A separate call: in OpenSSL 4.1.1, -ext changes the printed fingerprint.
  const sanText = openssl([...base, "-ext", "subjectAltName"]);
  const lines = [...text.split("\n"), ...sanText.split("\n")];
  const field = (prefix: string) =>
    lines.find((line) => line.startsWith(prefix));
  const sanHeader = lines.findIndex((line) =>
    line.includes("X509v3 Subject Alternative Name"),
  );
  const sanLine = sanHeader < 0 ? "" : (lines[sanHeader + 1] ?? "").trim();
  return {
    sha256: fingerprint(field("sha256 Fingerprint=")),
    sha1: fingerprint(openssl([...base, "-fingerprint", "-sha1"]).trim()),
    serial: (field("serial=") ?? "").slice("serial=".length),
    subject: (field("subject=") ?? "").slice("subject=".length),
    issuer: (field("issuer=") ?? "").slice("issuer=".length),
    sans: sanLine === "" ? [] : sanLine.split(", "),
    notBefore: isoDate(field("notBefore=")),
    notAfter: isoDate(field("notAfter=")),
  };
}

/** Adds `expect.certificates` and the OpenSSL version to one case. */
export async function crosscheck(caseDirectory: string): Promise<number> {
  const path = join(caseDirectory, "case.json");
  const definition = JSON.parse(readFileSync(path, "utf8")) as CaseFile;
  const engine = createEngine({
    crypto: globalThis.crypto,
    now: () => new Date(definition.validationTime),
  });
  const snapshot = await engine.addInputs(
    definition.inputs.map((name) => ({
      name,
      kind: "file" as const,
      bytes: new Uint8Array(readFileSync(join(caseDirectory, name))),
    })),
  );
  const certificates = snapshot.objects
    // Only certificates the parser reads; unreadable ones have no fields to compare.
    .filter((object) => object.kind === "certificate" && "validity" in object)
    .flatMap((object) => {
      try {
        return [opensslFacts(object.der)];
      } catch {
        // OpenSSL cannot read it; the case names no expectation for it.
        return [];
      }
    })
    .sort((a, b) => a.sha256.localeCompare(b.sha256));
  const { certificates: _old, ...rest } = definition.expect;
  const updated = {
    ...definition,
    expect: {
      ...rest,
      ...(certificates.length === 0 ? {} : { certificates }),
    },
    ...(certificates.length === 0 ? {} : { openssl: opensslVersion() }),
  };
  if (certificates.length === 0) {
    delete updated.openssl;
  }
  writeFileSync(path, `${JSON.stringify(updated, null, 2)}\n`);
  return certificates.length;
}

const isMain = import.meta.url === `file://${process.argv[1] ?? ""}`;
if (isMain) {
  try {
    const targets =
      process.argv.length > 2
        ? process.argv.slice(2).map((name) => join(corpusRoot, name))
        : globSync("**/case.json", { cwd: corpusRoot })
            .filter((file) => !file.startsWith("local/"))
            .map((file) => dirname(join(corpusRoot, file)));
    for (const directory of targets.sort()) {
      const count = await crosscheck(directory);
      console.log(
        `${directory.slice(corpusRoot.length + 1)}: ${String(count)}`,
      );
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
