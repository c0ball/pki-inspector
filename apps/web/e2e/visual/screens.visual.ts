// SPDX-License-Identifier: Apache-2.0
import { expect, test } from "@playwright/test";
import { openGallery, themes } from "./support.ts";

/**
 * Mockups of the main views (S-01b-19). Their baselines are the pictures in
 * docs/design/mockups, referenced by the sprint documents of S2 to S6.
 */
const screens = [
  "reference",
  "01-first-start",
  "02-input",
  "03-inventory",
  "04-details",
  "05-chain",
  "06-findings",
  "07-comparison",
  "08-worker-error",
  "09-extreme",
];

for (const screen of screens) {
  for (const theme of themes) {
    test(`${screen}, ${theme}`, async ({ page }) => {
      await openGallery(page, `screens/${screen}`, theme);
      await expect(page).toHaveScreenshot(`${screen}-${theme}.png`);
    });
  }
}

test("04-details, extensions", async ({ page }) => {
  await openGallery(page, "screens/04-details", "light");
  // Scroll only the details pane, so the extensions sit below its header.
  await page
    .getByRole("heading", { name: "Extensions" })
    .evaluate((heading) => {
      const pane = heading.closest('[data-area="details"]');
      if (pane !== null) {
        pane.scrollTop +=
          heading.getBoundingClientRect().top -
          pane.getBoundingClientRect().top -
          56;
      }
    });
  await expect(page).toHaveScreenshot("04-details-extensions-light.png");
});

test("reference, narrow window", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 900 });
  await openGallery(page, "screens/reference", "light");
  await expect(page).toHaveScreenshot("reference-narrow-light.png", {
    fullPage: true,
  });
});

test("panes scroll inside, the page never does", async ({ page }) => {
  for (const screen of screens) {
    await openGallery(page, `screens/${screen}`, "light");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight,
    );
    expect(overflow, screen).toBeLessThanOrEqual(0);
  }
});
