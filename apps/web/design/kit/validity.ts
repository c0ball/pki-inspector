// SPDX-License-Identifier: Apache-2.0
/** Validity traffic light of an inventory entry relative to the check time. */
import type { ObjectListItem } from "../../src/components/ObjectList.tsx";
import {
  formatDate,
  formatRelative,
} from "../../src/components/format/date.ts";
import type { Locale } from "../../src/i18n/i18n.ts";
import { formatMessage } from "../../src/i18n/i18n.ts";
import type { InventoryEntry } from "../fixtures/scenarios.ts";
import type { Bilingual } from "./copy.ts";

const copy: Bilingual<
  | "root"
  | "intermediate"
  | "leaf"
  | "expired"
  | "expiredMeta"
  | "notYetValid"
  | "notYetValidMeta"
  | "expiresMeta"
  | "validMeta"
> = {
  en: {
    root: "Root",
    intermediate: "Intermediate",
    leaf: "Leaf",
    expired: "Expired",
    expiredMeta: "{role}, expired {relative}",
    notYetValid: "Not yet valid",
    notYetValidMeta: "{role}, valid from {date}",
    expiresMeta: "{role}, expires {relative}",
    validMeta: "{role}, valid until {date}",
  },
  de: {
    root: "Root",
    intermediate: "Intermediate",
    leaf: "Leaf",
    expired: "Abgelaufen",
    expiredMeta: "{role}, abgelaufen {relative}",
    notYetValid: "Noch nicht gültig",
    notYetValidMeta: "{role}, gültig ab {date}",
    expiresMeta: "{role}, läuft {relative} ab",
    validMeta: "{role}, gültig bis {date}",
  },
};

const soonDays = 30;

export function inventoryItem(
  entry: InventoryEntry,
  checkTime: string,
  locale: Locale,
): ObjectListItem {
  const c = (key: keyof (typeof copy)["en"], params = {}) =>
    formatMessage(locale, copy[locale][key], params);
  const role = c(entry.role);
  const now = new Date(checkTime).getTime();
  const end = new Date(entry.notAfter).getTime();
  const start = new Date(entry.notBefore).getTime();
  const base = { id: entry.id, role: entry.role, name: entry.name };
  if (end < now) {
    return {
      ...base,
      state: "error",
      stateLabel: c("expired"),
      meta: c("expiredMeta", {
        role,
        relative: formatRelative(entry.notAfter, checkTime, locale),
      }),
    };
  }
  if (start > now) {
    return {
      ...base,
      state: "error",
      stateLabel: c("notYetValid"),
      meta: c("notYetValidMeta", {
        role,
        date: formatDate(entry.notBefore, locale),
      }),
    };
  }
  if (end - now < soonDays * 24 * 60 * 60 * 1000) {
    return {
      ...base,
      state: "expiring",
      meta: c("expiresMeta", {
        role,
        relative: formatRelative(entry.notAfter, checkTime, locale),
      }),
    };
  }
  return {
    ...base,
    state: "ok",
    meta: c("validMeta", { role, date: formatDate(entry.notAfter, locale) }),
  };
}
