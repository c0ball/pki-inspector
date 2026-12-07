// SPDX-License-Identifier: Apache-2.0
/** Name comparison for issuer candidates (S-04-3, R2). */
import type { NameInfo } from "../model/objects.ts";

export type NameMatch = "match" | "match-encoding-differs" | "mismatch";

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, index) => byte === b[index]);
}

/**
 * Equal bytes match; names equal only after normalisation match with a
 * different encoding, which clients that compare bytes do not see.
 */
export function compareNames(a: NameInfo, b: NameInfo): NameMatch {
  if (sameBytes(a.der, b.der)) {
    return "match";
  }
  return a.normalized === b.normalized ? "match-encoding-differs" : "mismatch";
}
