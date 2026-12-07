// SPDX-License-Identifier: Apache-2.0
/** What the views read about comparisons (S-06-5 to S-06-7). */
import type { Comparison, ObjectId, Snapshot } from "@pki-inspector/core";

/** CSR ↔ certificate comparisons an object takes part in. */
export function csrComparisonsOf(snapshot: Snapshot, id: string): Comparison[] {
  return snapshot.comparisons.filter(
    (comparison) =>
      comparison.kind === "csr-certificate" &&
      (comparison.left === id || comparison.right === id),
  );
}

/** Key comparisons of a key, or the key comparisons pointing at an object. */
export function keyComparisonsOf(snapshot: Snapshot, id: string): Comparison[] {
  return snapshot.comparisons.filter(
    (comparison) =>
      comparison.kind === "key-object" &&
      (comparison.left === id || comparison.right === id),
  );
}

/** The other side of a comparison seen from `id`. */
export const partnerOf = (comparison: Comparison, id: string): ObjectId =>
  comparison.left === id ? comparison.right : comparison.left;

/** Name of the first input an object was found in. */
export function inputNameOf(snapshot: Snapshot, id: string): string {
  const object = snapshot.objects.find((entry) => entry.id === id);
  const fragment = snapshot.fragments.find(
    (entry) => entry.id === object?.occurrences[0],
  );
  return (
    snapshot.inputs.find((input) => input.id === fragment?.inputId)?.name ?? ""
  );
}

/** Whether the details pane shows the "Comparison" tab for an object. */
export function hasComparisonTab(snapshot: Snapshot, id: string): boolean {
  const object = snapshot.objects.find((entry) => entry.id === id);
  if (object === undefined || "parseError" in object) {
    return false;
  }
  // A CSR always has the tab: without a partner it offers "Compare with …".
  return (
    object.kind === "csr" ||
    csrComparisonsOf(snapshot, id).length > 0 ||
    keyComparisonsOf(snapshot, id).length > 0
  );
}
