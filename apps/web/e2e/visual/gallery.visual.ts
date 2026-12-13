// SPDX-License-Identifier: Apache-2.0
import { expect, test } from "@playwright/test";
import { openGallery, themes } from "./support.ts";

/** Gallery pages with the building blocks in all states (S-01b-6). */
const pages = [
  "foundations/colors",
  "foundations/type",
  "foundations/status",
  "components/controls",
  "components/feedback",
  "components/lists",
  "components/values",
  "components/chain",
];

for (const route of pages) {
  for (const theme of themes) {
    test(`${route}, ${theme}`, async ({ page }) => {
      await openGallery(page, route, theme);
      await expect(page).toHaveScreenshot(
        `${route.replace("/", "-")}-${theme}.png`,
        { fullPage: true },
      );
    });
  }
}
