// SPDX-License-Identifier: Apache-2.0
import type { Locale } from "../../i18n/i18n.ts";

const dayMs = 24 * 60 * 60 * 1000;

/**
 * Absolute date and time in UTC, as certificates state them. UTC is written
 * out so nobody mistakes it for local time.
 */
export function formatDateTime(iso: string, locale: Locale): string {
  const text = new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(iso));
  return `${text} UTC`;
}

export function formatDate(iso: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "en-GB", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(iso));
}

/**
 * Distance from the check time in whole days or larger units, e.g.
 * "in 12 days", "3 months ago". The check time is a parameter (E11), never
 * the clock, so the same input always reads the same.
 */
export function formatRelative(
  iso: string,
  checkTime: string,
  locale: Locale,
): string {
  const days = Math.round(
    (new Date(iso).getTime() - new Date(checkTime).getTime()) / dayMs,
  );
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const abs = Math.abs(days);
  if (abs < 60) {
    return format.format(days, "day");
  }
  if (abs < 730) {
    return format.format(Math.round(days / 30.44), "month");
  }
  return format.format(Math.round(days / 365.25), "year");
}

/** Share of the validity period that has passed at the check time, 0 to 1. */
export function elapsedShare(
  notBefore: string,
  notAfter: string,
  checkTime: string,
): number {
  const start = new Date(notBefore).getTime();
  const end = new Date(notAfter).getTime();
  const now = new Date(checkTime).getTime();
  if (end <= start) {
    return 1;
  }
  return Math.min(1, Math.max(0, (now - start) / (end - start)));
}
