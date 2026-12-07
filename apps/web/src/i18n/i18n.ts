// SPDX-License-Identifier: Apache-2.0
import { messagesDe } from "./messages.de.ts";
import {
  messagesEn,
  type Message,
  type MessageKey,
  type Messages,
} from "./messages.en.ts";

export type Locale = "de" | "en";

export const locales: readonly Locale[] = ["de", "en"];

const catalogs: Readonly<Record<Locale, Messages>> = {
  de: messagesDe,
  en: messagesEn,
};

export type MessageParams = Readonly<Record<string, string | number>>;

/** First preferred browser language decides: `de*` → German, everything else English. */
export function detectLocale(languages: readonly string[]): Locale {
  const first = languages[0]?.toLowerCase() ?? "";
  return first === "de" || first.startsWith("de-") ? "de" : "en";
}

export function isLocale(value: unknown): value is Locale {
  return value === "de" || value === "en";
}

/** Picks the plural form (via the `count` parameter) and fills `{placeholders}`. */
export function formatMessage(
  locale: Locale,
  message: Message,
  params: MessageParams = {},
): string {
  let text: string;
  if (typeof message === "string") {
    text = message;
  } else {
    const count = typeof params.count === "number" ? params.count : 0;
    const form = new Intl.PluralRules(locale).select(count);
    text = form === "one" ? message.one : message.other;
  }
  return text.replace(/\{(\w+)\}/gu, (placeholder, name: string) => {
    const value = params[name];
    return value === undefined ? placeholder : String(value);
  });
}

export function translate(
  locale: Locale,
  key: MessageKey,
  params: MessageParams = {},
): string {
  return formatMessage(locale, catalogs[locale][key], params);
}
