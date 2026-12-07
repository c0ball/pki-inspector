// SPDX-License-Identifier: Apache-2.0
import { usePreferences } from "./state/preferences.ts";

/** Resets stored and in-memory preferences between component tests. */
export function resetPreferences(locale: "de" | "en" = "en"): void {
  localStorage.clear();
  usePreferences.setState({ theme: "system", locale });
  delete document.documentElement.dataset.theme;
}
