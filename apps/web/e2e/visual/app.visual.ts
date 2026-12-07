// SPDX-License-Identifier: Apache-2.0
import { expect, test } from "@playwright/test";
import { presetPreferences } from "../support.ts";
import { appUrl, settle, themes } from "./support.ts";

for (const theme of themes) {
  test(`app shell, ${theme}`, async ({ page }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto(appUrl);
    await settle(page);
    await expect(page).toHaveScreenshot(`app-shell-${theme}.png`);
  });

  test(`about dialog, ${theme}`, async ({ page }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto(appUrl);
    await page.getByRole("button", { name: "About" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot(`app-about-${theme}.png`, {
      // The commit changes with every build (and reads "unknown" without git).
      mask: [page.getByRole("dialog").locator("code")],
    });
  });
}
