// SPDX-License-Identifier: Apache-2.0
/**
 * Counter-check of the algorithm findings at certificates (sprint 9): what
 * node:crypto derives from the input files must be exactly what each
 * generated case expects for certificates. This keeps the case files and a
 * later run of the generators in step.
 */
import { globSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { describe, expect, test } from "vitest";
import {
  certificateAlgorithmFindings,
  certificateId,
  certificatesOf,
  type ExpectedFinding,
} from "./algorithm-findings.ts";
import { corpusRoot } from "./paths.ts";

interface CaseFile {
  readonly inputs: readonly string[];
  readonly generator?: string;
  readonly aliases?: Readonly<Record<string, string>>;
  readonly expect: { readonly findings: readonly ExpectedFinding[] };
}

const CODES = new Set(["ALG.CA_KEY_P256_DISTRUST", "ALG.RSA_KEY_TOO_SMALL"]);

const cases = globSync("**/case.json", { cwd: corpusRoot })
  .filter((file) => !file.startsWith("local/"))
  .map((file) => {
    const directory = join(corpusRoot, dirname(file));
    const definition = JSON.parse(
      readFileSync(join(corpusRoot, file), "utf8"),
    ) as CaseFile;
    return { name: relative(corpusRoot, directory), directory, definition };
  })
  .filter(({ definition }) => definition.generator !== undefined);

function read(path: string): string | Uint8Array {
  const bytes = readFileSync(path);
  const text = bytes.toString("utf8");
  return text.includes("-----BEGIN") ? text : new Uint8Array(bytes);
}

const byCodeAndRef = (a: ExpectedFinding, b: ExpectedFinding): number =>
  `${a.code} ${a.ref}`.localeCompare(`${b.code} ${b.ref}`);

describe("algorithm findings at certificates", () => {
  test("the corpus has generated cases", () => {
    expect(cases.length).toBeGreaterThan(50);
  });

  test.each(cases.map((entry) => [entry.name, entry] as const))(
    "%s",
    (_name, { directory, definition }) => {
      const files = Object.fromEntries(
        definition.inputs.map((file) => [file, read(join(directory, file))]),
      );
      const aliases = definition.aliases ?? {};
      const certificateRefs = new Set(
        certificatesOf(files).flatMap((certificate) => {
          const id = certificateId(certificate.raw);
          const alias = Object.entries(aliases).find(
            ([, value]) => value === id,
          )?.[0];
          return alias === undefined ? [id] : [id, alias];
        }),
      );
      const expected = definition.expect.findings.filter(
        (finding) =>
          CODES.has(finding.code) && certificateRefs.has(finding.ref),
      );
      expect(
        certificateAlgorithmFindings(files, aliases).sort(byCodeAndRef),
      ).toEqual([...expected].sort(byCodeAndRef));
    },
  );
});
