// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { describe, expect, test } from "vitest";
import { createEngine, type Finding, type Snapshot } from "../src/index.ts";
import {
  loadCases,
  localCorpusFiles,
  readCaseInput,
  type LoadedCase,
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
      return { code: finding.code, ref: `${ref.from}->${ref.to}` };
    case "placeholder":
    case "comparison":
      return { code: finding.code, ref: ref.id };
  }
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

      if (expected.paths !== undefined) {
        const actualPaths = snapshot.graph.paths.map((path) =>
          path.nodes.map((node) => aliasById.get(node) ?? node),
        );
        expect(actualPaths).toEqual(expected.paths);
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
