// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { describe, expect, test } from "vitest";
import {
  createEngine,
  type CertificateObject,
  type Finding,
  type GeneralName,
  type Snapshot,
} from "../src/index.ts";
import {
  loadCases,
  localCorpusFiles,
  readCaseInput,
  type LoadedCase,
  type OpensslCertificate,
} from "./corpus.ts";

const cases = loadCases();

/** Readable location of a fragment, e.g. `bundle.pem:pem[1]`. */
export function describeFragment(snapshot: Snapshot, id: string): string {
  const fragment = snapshot.fragments.find((entry) => entry.id === id);
  if (fragment === undefined) {
    return id;
  }
  const input = snapshot.inputs.find((entry) => entry.id === fragment.inputId);
  const name = input?.name ?? fragment.inputId;
  const location = fragment.location;
  switch (location.kind) {
    case "whole":
      return name;
    case "pem-block":
      return `${name}:pem[${String(location.index)}]`;
    case "json":
      return `${name}:${location.path}`;
    case "json-pem-block":
      return `${name}:${location.path}#${String(location.index)}`;
    case "text-line":
      return `${name}:line[${String(location.line)}]`;
    case "pkcs7-entry":
      return `${describeFragment(snapshot, location.parent)}/p7[${String(location.index)}]`;
  }
}

/** Readable reference for a finding: input name, fragment location, alias or id. */
function describeFinding(
  finding: Finding,
  snapshot: Snapshot,
  aliasById: ReadonlyMap<string, string>,
): { code: string; ref?: string } {
  const ref = finding.refs[0];
  if (ref === undefined) {
    return { code: finding.code };
  }
  switch (ref.kind) {
    case "input": {
      const input = snapshot.inputs.find((entry) => entry.id === ref.id);
      return { code: finding.code, ref: input?.name ?? ref.id };
    }
    case "fragment":
      return { code: finding.code, ref: describeFragment(snapshot, ref.id) };
    case "object":
      return { code: finding.code, ref: aliasById.get(ref.id) ?? ref.id };
    case "edge":
      return {
        code: finding.code,
        ref: `${alias(aliasById, ref.from)}->${alias(aliasById, ref.to)}`,
      };
    case "placeholder":
    case "comparison":
      return { code: finding.code, ref: ref.id };
  }
}

/** RFC 2253 output of OpenSSL: control characters escaped as \\XX. */
function opensslName(display: string): string {
  return display.replace(
    // eslint-disable-next-line no-control-regex -- control characters are what OpenSSL escapes
    /[\u0000-\u001f\u007f]/gu,
    (char) =>
      `\\${(char.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(2, "0")}`,
  );
}

function opensslIp(value: string): string {
  if (!value.includes(":")) {
    return value;
  }
  const [head = "", tail = ""] = value.split("::");
  const left = head === "" ? [] : head.split(":");
  const right = tail === "" ? [] : tail.split(":");
  const groups = value.includes("::")
    ? [
        ...left,
        ...new Array<string>(8 - left.length - right.length).fill("0"),
        ...right,
      ]
    : left;
  return groups
    .map((group) => group.replace(/^0+(?=.)/u, "").toUpperCase())
    .join(":");
}

function opensslSan(name: GeneralName): string {
  switch (name.type) {
    case "dns":
      return `DNS:${name.value}`;
    case "ip":
      return `IP Address:${opensslIp(name.value)}`;
    case "email":
      return `email:${name.value}`;
    case "uri":
      return `URI:${name.value}`;
    case "registered-id":
      return `Registered ID:${name.value}`;
    case "directory":
      // OpenSSL prints the name in encoding order with slashes.
      return `DirName:${name.value
        .split(",")
        .reverse()
        .map((part) => `/${part}`)
        .join("")}`;
    case "other-name":
      // OpenSSL names the UPN by its short name.
      return `othername: ${name.value.replace(/^User Principal Name: /u, "UPN:")}`;
    default:
      return `${name.type}:${name.value}`;
  }
}

/** The parser's values in the form OpenSSL prints them. */
function asOpenssl(certificate: CertificateObject): OpensslCertificate {
  const withoutFraction = (iso: string) => iso.replace(/\.\d+Z$/u, "Z");
  return {
    sha256: certificate.fingerprints.sha256,
    sha1: certificate.fingerprints.sha1,
    serial: `${certificate.serial.decimal.startsWith("-") ? "-" : ""}${certificate.serial.hex}`,
    subject: opensslName(certificate.subject.display),
    issuer: opensslName(certificate.issuer.display),
    sans: certificate.summary.subjectAltNames.map(opensslSan),
    notBefore: withoutFraction(certificate.validity.notBefore),
    notAfter: withoutFraction(certificate.validity.notAfter),
  };
}

/** Alias of an object id; every placeholder is "missing". */
function alias(aliasById: ReadonlyMap<string, string>, id: string): string {
  return id.startsWith("missing:") ? "missing" : (aliasById.get(id) ?? id);
}

const byCodeAndRef = (
  a: { code: string; ref?: string },
  b: { code: string; ref?: string },
): number =>
  `${a.code} ${a.ref ?? ""}`.localeCompare(`${b.code} ${b.ref ?? ""}`);

async function analyse(testCase: LoadedCase): Promise<Snapshot> {
  const { definition } = testCase;
  const engine = createEngine({
    crypto: globalThis.crypto,
    now: () => new Date(definition.validationTime),
  });
  await engine.setValidationTime(definition.validationTime);
  await engine.setPrecautionary(definition.precautionary ?? false);
  return engine.addInputs(
    definition.inputs.map((file) => ({
      name: file,
      kind: "file" as const,
      bytes: readCaseInput(testCase, file),
    })),
  );
}

describe("corpus", () => {
  test("contains at least the smoke case", () => {
    expect(cases.map((entry) => entry.name)).toContain("smoke/empty-input");
  });

  test.each(cases.map((entry) => [entry.name, entry] as const))(
    "%s",
    async (_name, testCase) => {
      const { expect: expected, aliases = {} } = testCase.definition;
      const snapshot = await analyse(testCase);
      // Certificate ids are the SHA-256 of their DER, as aliases name them.
      const aliasById = new Map(
        Object.entries(aliases).map(([alias, id]) => [id, alias]),
      );

      expect(snapshot.validationTime).toBe(
        new Date(testCase.definition.validationTime).toISOString(),
      );

      if (expected.containers !== undefined) {
        expect(snapshot.inputs.map((input) => input.container).sort()).toEqual(
          [...expected.containers].sort(),
        );
      }

      if (expected.objects !== undefined) {
        const count = (kind: string): number =>
          snapshot.objects.filter((object) => object.kind === kind).length;
        expect({
          certificate: count("certificate"),
          csr: count("csr"),
          privateKey: count("private-key"),
        }).toEqual({
          certificate: 0,
          csr: 0,
          privateKey: 0,
          ...expected.objects,
        });
      }

      if (expected.fragments !== undefined) {
        const actual = snapshot.fragments.map((fragment) => {
          const role =
            "vaultRole" in fragment.location
              ? fragment.location.vaultRole
              : undefined;
          return {
            ref: describeFragment(snapshot, fragment.id),
            type: fragment.detectedType,
            ...(role === undefined ? {} : { role }),
            ...(fragment.repairs.length === 0
              ? {}
              : { repairs: fragment.repairs.map((repair) => repair.kind) }),
          };
        });
        expect(actual).toEqual(expected.fragments);
      }

      const parsedCertificates = snapshot.objects.filter(
        (object): object is CertificateObject =>
          object.kind === "certificate" && "validity" in object,
      );
      if (parsedCertificates.length > 0) {
        // Every certificate is checked against OpenSSL (S-03-9).
        const byFingerprint = new Map(
          (expected.certificates ?? []).map((entry) => [entry.sha256, entry]),
        );
        for (const certificate of parsedCertificates) {
          const reference = byFingerprint.get(certificate.fingerprints.sha256);
          expect(
            reference,
            `OpenSSL values for ${certificate.subject.display}`,
          ).toBeDefined();
          // An unreadable SAN has no values to compare; OpenSSL prints noise for it.
          const sanUnreadable = certificate.parseIssues.some(
            (issue) =>
              issue.kind === "extension-unreadable" &&
              issue.oid === "2.5.29.17",
          );
          expect(asOpenssl(certificate)).toEqual(
            sanUnreadable && reference !== undefined
              ? { ...reference, sans: [] }
              : reference,
          );
        }
      }

      if (parsedCertificates.length > 0) {
        // Every case with certificates names its paths (S-04-9).
        expect(expected.paths, "expect.paths").toBeDefined();
      }
      if (expected.paths !== undefined) {
        const joined = (path: readonly string[]) => path.join(" → ");
        const actualPaths = snapshot.graph.paths.map((path) =>
          joined(path.nodes.map((node) => alias(aliasById, node))),
        );
        expect(actualPaths.sort()).toEqual(expected.paths.map(joined).sort());
      }
      if (expected.preferred !== undefined) {
        const preferred = snapshot.graph.paths
          .filter((path) => path.preferred)
          .map((path) =>
            path.nodes.map((node) => alias(aliasById, node)).join(" → "),
          );
        expect(preferred.sort()).toEqual(
          expected.preferred.map((path) => path.join(" → ")).sort(),
        );
      }
      for (const edge of expected.edges ?? []) {
        // Signature of every expected link against openssl verify (S-04-9).
        const status = snapshot.graph.edges.find(
          (entry) =>
            entry.kind === "issued-by" &&
            alias(aliasById, entry.from) === edge.child &&
            alias(aliasById, entry.to) === edge.issuer,
        );
        const signature =
          status?.kind === "issued-by" ? status.checks.signature : "missing";
        const verdict = `${edge.child} → ${edge.issuer}: OpenSSL ${edge.openssl}, engine ${signature}`;
        if (edge.openssl === "ok") {
          expect(["valid", "unsupported"], verdict).toContain(signature);
        } else if (edge.openssl.includes("signature failure")) {
          expect(signature, verdict).toBe("invalid");
        } else {
          // OpenSSL does not accept the issuer by name or key identifier, as
          // many clients do; the case must report exactly that for this link.
          expect(
            expected.findings.some(
              (entry) =>
                ["CHAIN.KEY_ID_MISMATCH", "CHAIN.NAME_MISMATCH"].includes(
                  entry.code,
                ) && entry.ref === `${edge.child}->${edge.issuer}`,
            ),
            verdict,
          ).toBe(true);
        }
      }

      const actualFindings = snapshot.findings
        .map((finding) => describeFinding(finding, snapshot, aliasById))
        .sort(byCodeAndRef);
      expect(actualFindings).toEqual([...expected.findings].sort(byCodeAndRef));
    },
  );
});

const localFiles = localCorpusFiles();

describe.skipIf(localFiles.length === 0)(
  "local corpus (corpus/local, never committed)",
  () => {
    test.each(localFiles.map((file) => [basename(file), file] as const))(
      "%s is read without errors",
      async (_name, file) => {
        const engine = createEngine({ crypto: globalThis.crypto });
        const snapshot = await engine.addInputs([
          {
            name: basename(file),
            kind: "file",
            bytes: new Uint8Array(readFileSync(file)),
          },
        ]);
        const blocking = new Set(["INPUT.UNREADABLE", "INPUT.UNRECOGNIZED"]);
        expect(
          snapshot.findings.filter((finding) => blocking.has(finding.code)),
        ).toEqual([]);
        expect(snapshot.inputs).toHaveLength(1);
      },
    );
  },
);
