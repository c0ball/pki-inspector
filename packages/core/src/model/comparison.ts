// SPDX-License-Identifier: Apache-2.0
import type { ComparisonId, ObjectId } from "./ids.ts";
import type { GeneralName } from "./objects.ts";

export interface Comparison {
  readonly id: ComparisonId;
  readonly kind: "csr-certificate" | "key-object";
  /** CSR or private key. */
  readonly left: ObjectId;
  /** Certificate, or certificate or CSR for key comparisons. */
  readonly right: ObjectId;
  readonly sameKey: boolean | "unknown";
  readonly method?: "structural" | "probe";
  readonly subject?: "same" | "changed";
  readonly subjectAltNames?: {
    readonly kept: readonly GeneralName[];
    readonly missing: readonly GeneralName[];
    readonly added: readonly GeneralName[];
  };
  readonly extensions?: readonly {
    readonly oid: string;
    readonly status: "kept" | "changed" | "missing" | "added";
  }[];
}
