// SPDX-License-Identifier: Apache-2.0
import type {
  ComparisonId,
  FragmentId,
  InputId,
  ObjectId,
  PlaceholderId,
} from "../model/ids.ts";

export type Severity = "error" | "warning" | "info";

export type FindingCategory =
  "input" | "signature" | "chain" | "validity" | "match";

export interface FindingSource {
  /** Distinguishes RFC requirements, CA/Browser Forum rules and implementation behaviour. */
  readonly kind: "rfc" | "cabf" | "implementation";
  readonly document: string;
  readonly section?: string;
}

/** Static part of a finding: fixed per code, never changed by a rule. */
export interface FindingDefinition<Code extends string = string> {
  readonly code: Code;
  readonly severity: Severity;
  readonly category: FindingCategory;
  readonly source?: FindingSource;
}

/** User-facing texts of a finding in one language. */
export interface FindingText {
  readonly title: string;
  readonly what: string;
  readonly why: string;
  readonly fix: string;
}

export type FindingRef =
  | { readonly kind: "input"; readonly id: InputId }
  | { readonly kind: "fragment"; readonly id: FragmentId }
  | { readonly kind: "object"; readonly id: ObjectId }
  | { readonly kind: "placeholder"; readonly id: PlaceholderId }
  | {
      readonly kind: "edge";
      readonly from: ObjectId;
      readonly to: ObjectId | PlaceholderId;
    }
  | { readonly kind: "comparison"; readonly id: ComparisonId };
