// SPDX-License-Identifier: Apache-2.0
import type { Finding } from "../findings/catalog.ts";
import type { Comparison } from "./comparison.ts";
import type { Graph } from "./graph.ts";
import type { Fragment, InputInfo } from "./inputs.ts";
import type { InventoryObject } from "./objects.ts";

/**
 * Complete, immutable state of the inventory as sent from the worker to the
 * user interface. Plain data only, so it survives a structured clone. Private
 * keys appear without their secret bytes.
 */
export interface Snapshot {
  readonly revision: number;
  /** Point in time the analysis refers to, ISO 8601. */
  readonly validationTime: string;
  /** Whether the precautionary algorithm checks are on (S-09-3). */
  readonly precautionary: boolean;
  readonly inputs: readonly InputInfo[];
  readonly fragments: readonly Fragment[];
  readonly objects: readonly InventoryObject[];
  readonly graph: Graph;
  readonly comparisons: readonly Comparison[];
  readonly findings: readonly Finding[];
}

export function emptySnapshot(validationTime: Date = new Date(0)): Snapshot {
  return {
    revision: 0,
    validationTime: validationTime.toISOString(),
    precautionary: false,
    inputs: [],
    fragments: [],
    objects: [],
    graph: { nodes: [], edges: [], paths: [] },
    comparisons: [],
    findings: [],
  };
}
