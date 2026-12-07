// SPDX-License-Identifier: Apache-2.0
import { SegmentedControl } from "../../components/SegmentedControl.tsx";
import { locales } from "../../i18n/i18n.ts";
import { useT } from "../../i18n/useT.ts";
import { themePreferences, usePreferences } from "../../state/preferences.ts";

export function LanguageSwitch() {
  const t = useT();
  const locale = usePreferences((state) => state.locale);
  const setLocale = usePreferences((state) => state.setLocale);
  return (
    <SegmentedControl
      aria-label={t("preferences.language")}
      items={locales.map((entry) => ({
        id: entry,
        label: t(`language.${entry}`),
      }))}
      selected={locale}
      onChange={setLocale}
    />
  );
}

export function ThemeSwitch() {
  const t = useT();
  const theme = usePreferences((state) => state.theme);
  const setTheme = usePreferences((state) => state.setTheme);
  return (
    <SegmentedControl
      aria-label={t("preferences.theme")}
      items={themePreferences.map((entry) => ({
        id: entry,
        label: t(`preferences.theme.${entry}`),
      }))}
      selected={theme}
      onChange={setTheme}
    />
  );
}
