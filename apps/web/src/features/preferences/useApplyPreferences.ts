// SPDX-License-Identifier: Apache-2.0
import { useEffect, useLayoutEffect, useState } from "react";
import { resolveTheme, usePreferences } from "../../state/preferences.ts";

const darkQuery = "(prefers-color-scheme: dark)";

/**
 * Sets theme and language on <html> right away, before React renders, so a
 * dark-theme user never sees a light first frame. The stored preferences are
 * read synchronously from localStorage by the store.
 */
export function applyPreferencesNow(): void {
  const { theme, locale } = usePreferences.getState();
  document.documentElement.dataset.theme = resolveTheme(
    theme,
    window.matchMedia(darkQuery).matches,
  );
  document.documentElement.lang = locale;
}

/** Applies theme and language to <html>, following system changes live. */
export function useApplyPreferences(): void {
  const theme = usePreferences((state) => state.theme);
  const locale = usePreferences((state) => state.locale);
  const [prefersDark, setPrefersDark] = useState(
    () => window.matchMedia(darkQuery).matches,
  );

  useEffect(() => {
    const query = window.matchMedia(darkQuery);
    const onChange = (event: MediaQueryListEvent): void => {
      setPrefersDark(event.matches);
    };
    query.addEventListener("change", onChange);
    return () => {
      query.removeEventListener("change", onChange);
    };
  }, []);

  // Layout effects run before the browser paints.
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = resolveTheme(theme, prefersDark);
  }, [theme, prefersDark]);

  useLayoutEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
}
