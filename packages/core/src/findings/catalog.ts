// SPDX-License-Identifier: Apache-2.0
import type { FindingDefinition, FindingRef, Severity } from "./types.ts";

/**
 * The catalog of all finding codes. A code is added together with the rule
 * that emits it, its texts in every language and at least one corpus case
 * that expects it; the catalog coverage test enforces the last part.
 *
 * Codes follow `AREA.NAME` and are stable: they appear in reports and tickets.
 */
const definitions = [
  {
    code: "INPUT.REPAIRED",
    severity: "info",
    category: "input",
    source: { kind: "rfc", document: "RFC 7468" },
  },
  { code: "INPUT.UNRECOGNIZED", severity: "warning", category: "input" },
  {
    code: "INPUT.UNREADABLE",
    severity: "error",
    category: "input",
    source: { kind: "rfc", document: "X.690" },
  },
  { code: "INPUT.NOT_YET_SUPPORTED", severity: "info", category: "input" },
  {
    code: "INPUT.PKCS7_EXTRA_CONTENT",
    severity: "info",
    category: "input",
    source: { kind: "rfc", document: "RFC 5652", section: "5.1" },
  },
  {
    code: "INPUT.LABEL_MISMATCH",
    severity: "info",
    category: "input",
    source: { kind: "rfc", document: "RFC 7468" },
  },
  { code: "INPUT.PRIVATE_KEY", severity: "warning", category: "input" },
  {
    code: "INPUT.ENCRYPTED_KEY",
    severity: "info",
    category: "input",
    source: { kind: "rfc", document: "RFC 5958" },
  },
  { code: "INPUT.LIMIT_EXCEEDED", severity: "error", category: "input" },
  {
    code: "INPUT.EXTENSION_UNREADABLE",
    severity: "warning",
    category: "input",
    source: { kind: "rfc", document: "RFC 5280", section: "4.2" },
  },
  {
    code: "SIG.INVALID",
    severity: "error",
    category: "signature",
    source: { kind: "rfc", document: "RFC 5280", section: "6.1.3 (a)(1)" },
  },
  {
    code: "SIG.SELF_INVALID",
    severity: "warning",
    category: "signature",
    source: { kind: "rfc", document: "RFC 5280", section: "6.1.1 (d)" },
  },
  { code: "SIG.UNSUPPORTED", severity: "warning", category: "signature" },
  {
    code: "SIG.CSR_INVALID",
    severity: "error",
    category: "signature",
    source: { kind: "rfc", document: "RFC 2986", section: "3 and 4.2" },
  },
  {
    code: "CHAIN.ISSUER_MISSING",
    severity: "warning",
    category: "chain",
    source: { kind: "rfc", document: "RFC 5280", section: "4.2.2.1" },
  },
  {
    code: "CHAIN.ROOT_MISSING",
    severity: "info",
    category: "chain",
    source: { kind: "rfc", document: "RFC 8446", section: "4.4.2" },
  },
  {
    code: "CHAIN.NAME_MISMATCH",
    severity: "error",
    category: "chain",
    source: { kind: "rfc", document: "RFC 5280", section: "6.1.3 (a)(4)" },
  },
  {
    code: "CHAIN.KEY_ID_MISMATCH",
    severity: "error",
    category: "chain",
    source: { kind: "rfc", document: "RFC 5280", section: "4.2.1.1" },
  },
  {
    code: "CHAIN.NAME_ENCODING_DIFFERS",
    severity: "warning",
    category: "chain",
    source: { kind: "rfc", document: "RFC 5280", section: "4.1.2.6 and 7.1" },
  },
  {
    code: "CHAIN.ORDER",
    severity: "warning",
    category: "chain",
    source: { kind: "rfc", document: "RFC 8446", section: "4.4.2" },
  },
  { code: "CHAIN.DUPLICATE", severity: "info", category: "chain" },
  { code: "CHAIN.UNRELATED_IN_BUNDLE", severity: "info", category: "chain" },
  {
    code: "CHAIN.MULTIPLE_PATHS",
    severity: "info",
    category: "chain",
    source: { kind: "rfc", document: "RFC 4158" },
  },
  {
    code: "CHAIN.CYCLE",
    severity: "warning",
    category: "chain",
    source: { kind: "rfc", document: "RFC 4158" },
  },
  { code: "VAULT.ISSUING_CA_NOT_ISSUER", severity: "error", category: "chain" },
  {
    code: "VALIDITY.EXPIRED",
    severity: "error",
    category: "validity",
    source: { kind: "rfc", document: "RFC 5280", section: "4.1.2.5" },
  },
  {
    code: "VALIDITY.NOT_YET_VALID",
    severity: "error",
    category: "validity",
    source: { kind: "rfc", document: "RFC 5280", section: "4.1.2.5" },
  },
  { code: "VALIDITY.EXPIRES_SOON", severity: "warning", category: "validity" },
  {
    code: "MATCH.CSR_KEY_DIFFERS",
    severity: "error",
    category: "match",
    source: { kind: "rfc", document: "RFC 2986", section: "4.1" },
  },
  { code: "MATCH.SAN_MISSING", severity: "warning", category: "match" },
  { code: "MATCH.SAN_ADDED", severity: "info", category: "match" },
  { code: "MATCH.SUBJECT_CHANGED", severity: "info", category: "match" },
  { code: "MATCH.EXTENSION_CHANGED", severity: "info", category: "match" },
  { code: "MATCH.KEY_UNMATCHED", severity: "warning", category: "match" },
  { code: "MATCH.KEY_CHECK_UNAVAILABLE", severity: "info", category: "match" },
] as const satisfies readonly FindingDefinition[];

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
    throw new Error(`Unknown finding code: ${code}`);
  }
  return definition;
}
