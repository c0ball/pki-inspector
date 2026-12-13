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
  "input" | "signature" | "chain" | "validity" | "match" | "algorithm";

export interface FindingSource {
  /**
   * RFC requirements, CA/Browser Forum rules, the behaviour of an
   * implementation (a browser, an operating system) or the guidance of an
   * agency such as NIST or the NSA (S-09-5).
   */
  readonly kind: "rfc" | "cabf" | "implementation" | "guidance";
  readonly document: string;
  readonly section?: string;
  /**
   * Fixed address from the catalog, never from an input. RFCs and X.690 are
   * linked by their name instead.
   */
  readonly url?: string;
}

/** Static part of a finding: fixed per code, never changed by a rule. */
export interface FindingDefinition<Code extends string = string> {
  readonly code: Code;
  readonly severity: Severity;
  readonly category: FindingCategory;
  readonly sources?: readonly FindingSource[];
  /** Reported only while the precautionary checks are on (S-09-3). */
  readonly precautionary?: true;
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
