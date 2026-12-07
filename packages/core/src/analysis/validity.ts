// SPDX-License-Identifier: Apache-2.0
/**
 * Validity traffic light relative to the check time (S-03-5, RFC 5280,
 * 4.1.2.5): a certificate is valid when notBefore ≤ t ≤ notAfter, both
 * bounds included. Less time left than min(30 days, a third of the lifetime)
 * is a warning (S-04-8), so short-lived certificates do not warn all along.
 */

export const EXPIRES_SOON_DAYS = 30;

const DAY = 24 * 60 * 60 * 1000;

export type ValidityState = "not-yet-valid" | "expired" | "expiring" | "valid";

export interface Validity {
  readonly state: ValidityState;
  /**
   * Whole days: until the start (not yet valid), since expiry (expired) or
   * left until expiry (expiring, valid).
   */
  readonly days: number;
  /** The "expires soon" threshold of this certificate, in whole days. */
  readonly threshold: number;
}

export function validityAt(
  notBefore: string,
  notAfter: string,
  time: string,
): Validity {
  const t = Date.parse(time);
  const start = Date.parse(notBefore);
  const end = Date.parse(notAfter);
  const soon = Math.min(EXPIRES_SOON_DAYS * DAY, (end - start) / 3);
  const threshold = Math.floor(soon / DAY);
  if (t < start) {
    return {
      state: "not-yet-valid",
      days: Math.floor((start - t) / DAY),
      threshold,
    };
  }
  if (t > end) {
    return { state: "expired", days: Math.floor((t - end) / DAY), threshold };
  }
  const left = end - t;
  return {
    state: left < soon ? "expiring" : "valid",
    days: Math.floor(left / DAY),
    threshold,
  };
}
