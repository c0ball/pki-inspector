// SPDX-License-Identifier: Apache-2.0
/**
 * The chain of every corpus case (S-05-14, acceptance of S5): for each path
 * start, the spine is the expected preferred path and the branches give back
 * the other expected paths.
 */
import {
  createEngine,
  type ObjectId,
  type Snapshot,
} from "@pki-inspector/core";
import { describe, expect, test } from "vitest";
import { chainView, type Branch, type NodeRef } from "./chainView.ts";

interface Case {
  readonly inputs: readonly string[];
  readonly validationTime: string;
  readonly aliases?: Readonly<Record<string, string>>;
  readonly expect: {
    readonly paths?: readonly (readonly string[])[];
    readonly preferred?: readonly (readonly string[])[];
  };
}

const root = "../../../../../corpus/";
const definitions = import.meta.glob<Case>(
  "../../../../../corpus/**/case.json",
  {
    eager: true,
    import: "default",
  },
);
const files = import.meta.glob<string>(
  ["../../../../../corpus/*/*/*", "!**/case.json", "!**/local/**"],
  { query: "?bytes", import: "default", eager: true },
);

const cases = Object.entries(definitions)
  .filter(([path]) => !path.includes("/local/"))
  .map(([path, definition]) => ({
    name: path.slice(root.length, -"/case.json".length),
    directory: path.slice(0, -"case.json".length),
    definition,
  }))
  .filter(({ definition }) => (definition.expect.paths ?? []).length > 0)
  .sort((a, b) => a.name.localeCompare(b.name));

async function analyse(directory: string, definition: Case): Promise<Snapshot> {
  const engine = createEngine({
    crypto: globalThis.crypto,
    now: () => new Date(definition.validationTime),
  });
  await engine.setValidationTime(definition.validationTime);
  const inputs = definition.inputs.map((file) => {
    // `?bytes` (vitest.config.ts) carries binary inputs as Base64.
    const base64 = files[`${directory}${file}`];
    if (base64 === undefined) {
      throw new Error(`missing input ${directory}${file}`);
    }
    return {
      name: file,
      kind: "file" as const,
      bytes: Uint8Array.from(atob(base64), (char) => char.charCodeAt(0)),
    };
  });
  return engine.addInputs(inputs);
}

describe("chain view of the corpus", () => {
  test("finds the cases with paths", () => {
    expect(cases.length).toBeGreaterThan(50);
  });

  test.each(cases.map((entry) => [entry.name, entry] as const))(
    "%s",
    async (_name, { directory, definition }) => {
      const snapshot = await analyse(directory, definition);
      const aliases = definition.aliases ?? {};
      const aliasById = new Map(
        Object.entries(aliases).map(([alias, id]) => [id, alias]),
      );
      const alias = (node: NodeRef | string): string => {
        const id = typeof node === "string" ? node : node.id;
        return id.startsWith("missing:")
          ? "missing"
          : (aliasById.get(id) ?? id);
      };
      const expectedPaths = definition.expect.paths ?? [];
      const starts = [...new Set(expectedPaths.map((path) => path[0] ?? ""))];

      for (const start of starts) {
        const id = aliases[start] as ObjectId | undefined;
        expect(id, `alias ${start}`).toBeDefined();
        if (id === undefined) {
          continue;
        }
        const view = chainView(snapshot, id);
        expect(view.kind, start).toBe("chain");
        if (view.kind !== "chain") {
          continue;
        }
        const ofStart = expectedPaths.filter((path) => path[0] === start);
        // Bottom to top, as the corpus writes paths; a cycle repeats a node.
        const spinePath = [...view.spine.nodes].reverse().map(alias);
        if (view.spine.cycleTo !== undefined) {
          spinePath.push(alias(view.spine.cycleTo));
        }
        const preferred =
          definition.expect.preferred?.find((path) => path[0] === start) ??
          (ofStart.length === 1 ? ofStart[0] : undefined);
        if (preferred !== undefined) {
          expect(spinePath, `spine of ${start}`).toEqual(preferred);
        }

        const full = (branch: Branch): string[] => {
          const below = spinePath.slice(
            0,
            spinePath.indexOf(alias(branch.issues)) + 1,
          );
          const own = [...branch.nodes].reverse().map(alias);
          if (branch.cycleTo !== undefined) {
            own.push(alias(branch.cycleTo));
          }
          const above =
            branch.joins === undefined
              ? []
              : spinePath.slice(spinePath.indexOf(alias(branch.joins)));
          return [...below, ...own, ...above];
        };
        const shown = [spinePath, ...view.branches.map(full)];
        expect(
          shown.map((path) => path.join(" ")).sort(),
          `paths of ${start}`,
        ).toEqual(ofStart.map((path) => path.join(" ")).sort());
        expect(view.summary.paths).toBe(ofStart.length);
      }
    },
  );
});
