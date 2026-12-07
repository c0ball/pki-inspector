// SPDX-License-Identifier: Apache-2.0
/**
 * Texts of mockup screens. Views of later sprints are not built yet, so their
 * texts live next to the mockups; each sprint moves the texts it builds into
 * the UI catalogs (src/i18n).
 */
import { formatMessage, type Locale } from "../../src/i18n/i18n.ts";
import { usePreferences } from "../../src/state/preferences.ts";

export type Bilingual<Key extends string> = Readonly<
  Record<Locale, Readonly<Record<Key, string>>>
>;

export function useBilingual<Key extends string>(
  dict: Bilingual<Key>,
): {
  readonly locale: Locale;
  readonly c: (key: Key, params?: Readonly<Record<string, string>>) => string;
} {
  const locale = usePreferences((state) => state.locale);
  return {
    locale,
    c: (key, params) => formatMessage(locale, dict[locale][key], params),
  };
}

/** A string in both languages, for mockup data. */
export type Localized = Readonly<Record<Locale, string>>;
