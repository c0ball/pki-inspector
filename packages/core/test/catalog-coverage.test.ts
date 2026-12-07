// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "vitest";
import {
  findingDefinitions,
  findingTextsDe,
  findingTextsEn,
} from "../src/index.ts";
import { loadCases } from "./corpus.ts";

const expectedCodes = new Set(
  loadCases().flatMap((testCase) =>
    testCase.definition.expect.findings.map((finding) => finding.code),
  ),
);
const catalogCodes = findingDefinitions.map(
  (definition) => definition.code as string,
);

describe("finding catalog", () => {
  test("every code is expected by at least one corpus case", () => {
    const untested = catalogCodes.filter((code) => !expectedCodes.has(code));
    expect(untested).toEqual([]);
  });

  test("corpus cases only expect codes that exist in the catalog", () => {
    const unknown = [...expectedCodes].filter(
      (code) => !catalogCodes.includes(code),
    );
    expect(unknown).toEqual([]);
  });

  test("codes are unique and follow AREA.NAME", () => {
    expect(new Set(catalogCodes).size).toBe(catalogCodes.length);
    for (const code of catalogCodes) {
      expect(code).toMatch(/^[A-Z]+\.[A-Z0-9_]+$/);
    }
  });

  test("every code has texts in English and German", () => {
    expect(Object.keys(findingTextsEn).sort()).toEqual(
      [...catalogCodes].sort(),
    );
    expect(Object.keys(findingTextsDe).sort()).toEqual(
      [...catalogCodes].sort(),
    );
  });
});
