// SPDX-License-Identifier: Apache-2.0
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { detectLocale, isLocale, type Locale } from "../i18n/i18n.ts";

export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export const themePreferences: readonly ThemePreference[] = [
  "system",
  "light",
  "dark",
];

function isThemePreference(value: unknown): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

interface PreferencesState {
  readonly theme: ThemePreference;
  readonly locale: Locale;
  /** Precautionary algorithm checks (S-09-3); off unless chosen. */
  readonly precautionary: boolean;
  readonly setTheme: (theme: ThemePreference) => void;
  readonly setLocale: (locale: Locale) => void;
  readonly setPrecautionary: (on: boolean) => void;
}

/**
 * localStorage key. Language, theme and the precautionary-checks switch are
 * the only things the app stores (W6, S-09-7); never PKI data.
 */
export const PREFERENCES_STORAGE_KEY = "pki-inspector.preferences";

export const usePreferences = create<PreferencesState>()(
  persist(
    (set) => ({
      theme: "system",
      locale: detectLocale(navigator.languages),
      precautionary: false,
      setTheme: (theme) => {
        set({ theme });
      },
      setLocale: (locale) => {
        set({ locale });
      },
      setPrecautionary: (precautionary) => {
        set({ precautionary });
      },
    }),
    {
      name: PREFERENCES_STORAGE_KEY,
      version: 1,
      partialize: ({ theme, locale, precautionary }) => ({
        theme,
        locale,
        precautionary,
      }),
      // Stored values are untrusted: keep only known values.
      merge: (persisted, current) => {
        const stored = (persisted ?? {}) as Partial<
          Record<"theme" | "locale" | "precautionary", unknown>
        >;
        return {
          ...current,
          theme: isThemePreference(stored.theme) ? stored.theme : current.theme,
          locale: isLocale(stored.locale) ? stored.locale : current.locale,
          precautionary:
            typeof stored.precautionary === "boolean"
              ? stored.precautionary
              : current.precautionary,
        };
      },
    },
  ),
);

export function resolveTheme(
  preference: ThemePreference,
  prefersDark: boolean,
): ResolvedTheme {
  if (preference === "system") {
    return prefersDark ? "dark" : "light";
  }
  return preference;
}
