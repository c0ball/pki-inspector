// SPDX-License-Identifier: Apache-2.0
import { useEffect, useState } from "react";
import { resolveTheme, usePreferences } from "../../state/preferences.ts";

const darkQuery = "(prefers-color-scheme: dark)";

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

  useEffect(() => {
    document.documentElement.dataset.theme = resolveTheme(theme, prefersDark);
  }, [theme, prefersDark]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
}
