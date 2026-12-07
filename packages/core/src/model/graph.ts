// SPDX-License-Identifier: Apache-2.0
import type { ComparisonId, ObjectId, PlaceholderId } from "./ids.ts";

export type Role =
  "root" | "intermediate" | "leaf" | "self-signed-leaf" | "csr" | "private-key";

export type ValidityStatus = "valid" | "expiring" | "expired" | "not-yet-valid";

export type SignatureStatus =
  "valid" | "invalid" | "unsupported" | "error" | "not-checked";

export type GraphNode =
  | {
      readonly kind: "object";
      readonly objectId: ObjectId;
      readonly role: Role;
      /** `null` for CSRs and keys. */
      readonly validity: ValidityStatus | null;
      /** Only for certificates whose issuer equals their subject. */
      readonly selfSignature?: SignatureStatus;
    }
  | {
      readonly kind: "placeholder";
      readonly id: PlaceholderId;
      readonly expectedSubject: string;
      /** AKI of the child certificate. */
      readonly expectedKeyId: string | null;
      readonly aiaCaIssuers: readonly string[];
    };

export interface IssuerChecks {
  readonly name: "match" | "match-encoding-differs" | "mismatch";
  /** `not-applicable` when AKI or SKI is missing. */
  readonly keyId: "match" | "mismatch" | "not-applicable";
  readonly signature: SignatureStatus;
}

export type GraphEdge =
  | {
      readonly kind: "issued-by";
      readonly from: ObjectId;
      readonly to: ObjectId | PlaceholderId;
      readonly checks: IssuerChecks;
    }
  | {
      readonly kind: "same-key";
      readonly from: ObjectId;
      readonly to: ObjectId;
    }
  | {
      readonly kind: "requested-by";
      readonly from: ObjectId;
      readonly to: ObjectId;
      readonly comparisonId: ComparisonId;
    };

export interface ChainPath {
  /** From the leaf up to the top. */
  readonly nodes: readonly (ObjectId | PlaceholderId)[];
  readonly end: "root" | "placeholder" | "cycle" | "depth-limit";
  readonly preferred: boolean;
}

export interface Graph {
  readonly nodes: readonly GraphNode[];
  readonly edges: readonly GraphEdge[];
  readonly paths: readonly ChainPath[];
}
