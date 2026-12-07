// SPDX-License-Identifier: Apache-2.0
import {
  ToggleButton,
  ToggleButtonGroup,
  type Key,
} from "react-aria-components";
import { isLocale, locales } from "../../i18n/i18n.ts";
import { useT } from "../../i18n/useT.ts";
import {
  themePreferences,
  usePreferences,
  type ThemePreference,
} from "../../state/preferences.ts";
import controls from "../../components/controls.module.css";

function firstKey(keys: Set<Key>): Key | undefined {
  return keys.values().next().value;
}

export function LanguageSwitch() {
  const t = useT();
  const locale = usePreferences((state) => state.locale);
  const setLocale = usePreferences((state) => state.setLocale);
  return (
    <ToggleButtonGroup
      className={controls.group}
      aria-label={t("preferences.language")}
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={[locale]}
      onSelectionChange={(keys) => {
        const key = firstKey(keys);
        if (isLocale(key)) {
          setLocale(key);
        }
      }}
    >
      {locales.map((entry) => (
        <ToggleButton key={entry} id={entry} className={controls.toggle}>
          {t(`language.${entry}`)}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}

export function ThemeSwitch() {
  const t = useT();
  const theme = usePreferences((state) => state.theme);
  const setTheme = usePreferences((state) => state.setTheme);
  return (
    <ToggleButtonGroup
      className={controls.group}
      aria-label={t("preferences.theme")}
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={[theme]}
      onSelectionChange={(keys) => {
        const key = firstKey(keys);
        if (themePreferences.includes(key as ThemePreference)) {
          setTheme(key as ThemePreference);
        }
      }}
    >
      {themePreferences.map((entry) => (
        <ToggleButton key={entry} id={entry} className={controls.toggle}>
          {t(`preferences.theme.${entry}`)}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
