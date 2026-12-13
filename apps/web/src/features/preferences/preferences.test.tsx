// SPDX-License-Identifier: Apache-2.0
import { beforeEach, describe, expect, test } from "vitest";
import { render } from "vitest-browser-react";
import {
  PREFERENCES_STORAGE_KEY,
  resolveTheme,
  usePreferences,
} from "../../state/preferences.ts";
import { resetPreferences } from "../../test-utils.ts";
import { LanguageSwitch, ThemeSwitch } from "./PreferenceSwitches.tsx";
import { useApplyPreferences } from "./useApplyPreferences.ts";

function Harness() {
  useApplyPreferences();
  return (
    <>
      <LanguageSwitch />
      <ThemeSwitch />
    </>
  );
}

function stored(): unknown {
  return JSON.parse(localStorage.getItem(PREFERENCES_STORAGE_KEY) ?? "null");
}

describe("preferences", () => {
  beforeEach(() => {
    resetPreferences("en");
  });

  test("switching the theme sets data-theme and stores only theme, language and the precautionary switch", async () => {
    const screen = await render(<Harness />);
    await screen.getByRole("radio", { name: "Dark" }).click();
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(stored()).toEqual({
      state: { theme: "dark", locale: "en", precautionary: false },
      version: 1,
    });

    await screen.getByRole("radio", { name: "Light" }).click();
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  test("switching the language translates the interface and sets <html lang>", async () => {
    const screen = await render(<Harness />);
    await screen.getByRole("radio", { name: "Deutsch" }).click();
    await expect
      .element(screen.getByRole("radio", { name: "Dunkel" }))
      .toBeVisible();
    expect(document.documentElement.lang).toBe("de");
    expect(stored()).toMatchObject({ state: { locale: "de" } });
  });

  test("the precautionary switch is stored; a stored value that is no boolean is ignored (S-09-7)", async () => {
    usePreferences.getState().setPrecautionary(true);
    expect(stored()).toMatchObject({ state: { precautionary: true } });

    localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({ state: { precautionary: "yes" }, version: 1 }),
    );
    usePreferences.setState({ precautionary: false });
    await usePreferences.persist.rehydrate();
    expect(usePreferences.getState().precautionary).toBe(false);
  });

  test("the system theme follows prefers-color-scheme", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
  });
});
