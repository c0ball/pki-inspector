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
import { intentOf, matchesSubject } from "./structure.ts";

interface CaseFile {
  readonly inputs: readonly string[];
  readonly validationTime: string;
  readonly generator?: string;
  readonly aliases?: Record<string, string>;
  openssl?: string;
  readonly expect: {
    certificates?: unknown[];
    edges?: unknown[];
    paths?: unknown[];
    findings: unknown[];
  } & Record<string, unknown>;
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

interface Present {
  readonly id: string;
  readonly der: Uint8Array;
  readonly subject: string;
  readonly issuer: string;
  readonly isCa: boolean;
}

interface Structure {
  readonly aliases: Record<string, string>;
  readonly paths: string[][];
  readonly findings: { code: string; ref: string }[];
}

const DERIVED = new Set([
  "CHAIN.ISSUER_MISSING",
  "CHAIN.ROOT_MISSING",
  "CHAIN.MULTIPLE_PATHS",
]);

/** Aliases, paths and missing-issuer findings from the intended structure. */
function deriveStructure(present: readonly Present[]): Structure {
  const intents = present.map((certificate) => {
    const intent = intentOf(
      certificate.subject,
      certificate.issuer,
      certificate.isCa,
    );
    if (intent === undefined) {
      throw new Error(`No intended structure for ${certificate.subject}`);
    }
    return { certificate, intent };
  });
  const aliases: Record<string, string> = {};
  const aliasOf = new Map<string, string>();
  for (const { certificate, intent } of intents) {
    let alias = intent.alias;
    for (let n = 2; alias in aliases; n += 1) {
      alias = `${intent.alias}-${String(n)}`;
    }
    aliases[alias] = certificate.id;
    aliasOf.set(certificate.id, alias);
  }
  const issuersOf = (id: string): string[] => {
    const entry = intents.find((item) => item.certificate.id === id);
    if (entry === undefined) {
      return [];
    }
    return intents
      .filter(
        (other) =>
          other.certificate.id !== id &&
          entry.intent.issuers.some((pattern) =>
            matchesSubject(pattern, other.certificate.subject),
          ),
      )
      .map((other) => other.certificate.id);
  };
  const issued = new Set(
    intents.flatMap(({ certificate }) => issuersOf(certificate.id)),
  );
  const starts = intents
    .filter(
      ({ certificate, intent }) => !intent.ca || !issued.has(certificate.id),
    )
    .map(({ certificate }) => certificate.id);
  const paths: string[][] = [];
  const findings: { code: string; ref: string }[] = [];
  for (const start of starts) {
    const found: string[][] = [];
    const walk = (trail: string[]): void => {
      const current = trail[trail.length - 1] ?? "";
      const intent = intents.find(
        (item) => item.certificate.id === current,
      )?.intent;
      if (intent === undefined || intent.issuers.length === 0) {
        found.push(trail);
        return;
      }
      const next = issuersOf(current);
      if (next.length === 0) {
        found.push([...trail, "missing"]);
        return;
      }
      for (const issuer of next) {
        if (trail.includes(issuer)) {
          found.push([...trail, issuer]);
        } else {
          walk([...trail, issuer]);
        }
      }
    };
    walk([start]);
    paths.push(...found.map((path) => path.map((id) => aliasOf.get(id) ?? id)));
    if (found.length > 1) {
      findings.push({
        code: "CHAIN.MULTIPLE_PATHS",
        ref: aliasOf.get(start) ?? start,
      });
    }
  }
  for (const { certificate, intent } of intents) {
    if (intent.issuers.length > 0 && issuersOf(certificate.id).length === 0) {
      findings.push({
        code: intent.ca ? "CHAIN.ROOT_MISSING" : "CHAIN.ISSUER_MISSING",
        ref: `${aliasOf.get(certificate.id) ?? ""}->missing`,
      });
    }
  }
  return { aliases, paths, findings };
}

const pem = (der: Uint8Array): string =>
  [
    "-----BEGIN CERTIFICATE-----",
    ...(Buffer.from(der)
      .toString("base64")
      .match(/.{1,64}/gu) ?? []),
    "-----END CERTIFICATE-----",
    "",
  ].join("\n");

/** What `openssl verify -partial_chain` says about one link (S-04-9). */
export function opensslVerify(child: Uint8Array, issuer: Uint8Array): string {
  const childFile = join(work, "child.pem");
  const issuerFile = join(work, "issuer.pem");
  writeFileSync(childFile, pem(child));
  writeFileSync(issuerFile, pem(issuer));
  try {
    openssl([
      "verify",
      "-partial_chain",
      "-no_check_time",
      "-CAfile",
      issuerFile,
      childFile,
    ]);
    return "ok";
  } catch (error) {
    const failed = error as { stdout?: string; stderr?: string };
    const output = (failed.stdout ?? "") + (failed.stderr ?? "");
    return (
      /error \d+ at \d+ depth lookup: (.+)/u.exec(output)?.[1]?.trim() ??
      "failed"
    );
  }
}

/**
 * Adds `expect.certificates`, aliases, paths, the openssl verdict for every
 * link of the expected paths and the OpenSSL version to one case.
 */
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
  const present: Present[] = snapshot.objects.flatMap((object) =>
    object.kind === "certificate" && "validity" in object
      ? [
          {
            id: object.id,
            der: object.der,
            subject: object.subject.display,
            issuer: object.issuer.display,
            isCa: object.summary.isCA === true,
          },
        ]
      : [],
  );
  const certificates = present
    .flatMap((object) => {
      try {
        return [opensslFacts(object.der)];
      } catch {
        // OpenSSL cannot read it; the case names no expectation for it.
        return [];
      }
    })
    .sort((a, b) => a.sha256.localeCompare(b.sha256));

  // Cases that break structure on purpose (analysis.ts) bring their own
  // aliases and paths; all others follow the intent in structure.ts.
  const own = definition.generator === "tools/corpus-gen/src/analysis.ts";
  const structure: Structure | null =
    present.length === 0 || own ? null : deriveStructure(present);
  const aliases: Record<string, string> = {
    ...(structure?.aliases ?? definition.aliases ?? {}),
  };
  // CSRs and keys get readable names too (S-06-10): csr, csr-2, key, key-2.
  const aliased = new Set(Object.values(aliases));
  for (const object of snapshot.objects) {
    const base =
      object.kind === "csr"
        ? "csr"
        : object.kind === "private-key"
          ? "key"
          : null;
    if (base === null || aliased.has(object.id)) {
      continue;
    }
    let alias = base;
    for (let n = 2; alias in aliases; n += 1) {
      alias = `${base}-${String(n)}`;
    }
    aliases[alias] = object.id;
    aliased.add(object.id);
  }
  const paths = (structure?.paths ??
    definition.expect.paths ??
    []) as string[][];
  const idOf = (alias: string) => aliases[alias];
  const aliasById = new Map(
    Object.entries(aliases).map(([alias, id]) => [id, alias]),
  );
  const edges: { child: string; issuer: string; openssl: string }[] = [];
  // Links a case names outside its paths, e.g. the failed link of a broken leaf.
  const named = own
    ? (
        (definition.expect.edges ?? []) as { child: string; issuer: string }[]
      ).map((edge) => [edge.child, edge.issuer])
    : [];
  for (const chain of [...paths, ...named]) {
    for (let index = 0; index + 1 < chain.length; index += 1) {
      const child = chain[index] ?? "";
      const issuer = chain[index + 1] ?? "";
      if (
        issuer === "missing" ||
        edges.some((edge) => edge.child === child && edge.issuer === issuer)
      ) {
        continue;
      }
      const childDer = present.find((entry) => entry.id === idOf(child))?.der;
      const issuerDer = present.find((entry) => entry.id === idOf(issuer))?.der;
      if (childDer !== undefined && issuerDer !== undefined) {
        edges.push({
          child,
          issuer,
          openssl: opensslVerify(childDer, issuerDer),
        });
      }
    }
  }
  const findings = (
    definition.expect.findings as { code: string; ref?: string }[]
  )
    .filter((entry) => structure === null || !DERIVED.has(entry.code))
    .map((entry) => ({
      ...entry,
      ...(entry.ref === undefined
        ? {}
        : { ref: aliasById.get(entry.ref) ?? entry.ref }),
    }));
  const { certificates: _old, edges: _oldEdges, ...rest } = definition.expect;
  const updated = {
    ...definition,
    ...(Object.keys(aliases).length === 0 ? {} : { aliases }),
    expect: {
      ...rest,
      ...(present.length === 0 ? {} : { paths }),
      findings: [...findings, ...(structure?.findings ?? [])],
      ...(certificates.length === 0 ? {} : { certificates }),
      ...(edges.length === 0 ? {} : { edges }),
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
