// SPDX-License-Identifier: Apache-2.0
import type { FindingDefinition, FindingRef, Severity } from "./types.ts";

/**
 * The catalog of all finding codes. A code is added together with the rule
 * that emits it, its texts in every language and at least one corpus case
 * that expects it; the catalog coverage test enforces the last part.
 *
 * Codes follow `AREA.NAME` and are stable: they appear in reports and tickets.
 */
const definitions = [] as const satisfies readonly FindingDefinition[];

export type FindingCode = (typeof definitions)[number]["code"];

export const findingDefinitions: readonly FindingDefinition<FindingCode>[] =
  definitions;

/** A finding emitted by a rule: code plus parameters, never prose. */
export interface Finding {
  readonly code: FindingCode;
  readonly severity: Severity;
  readonly refs: readonly FindingRef[];
  readonly params: Readonly<Record<string, string | number>>;
}

export function findingDefinition(
  code: FindingCode,
): FindingDefinition<FindingCode> {
  const definition = findingDefinitions.find((entry) => entry.code === code);
  if (definition === undefined) {
    throw new Error(`Unknown finding code: ${String(code)}`);
  }
  return definition;
}
