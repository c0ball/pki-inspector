// SPDX-License-Identifier: Apache-2.0
import { expect, test, type Page } from "@playwright/test";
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
  "10-csr-details",
  "11-key-details",
];

for (const screen of screens) {
  for (const theme of themes) {
    test(`${screen}, ${theme}`, async ({ page }) => {
      await openGallery(page, `screens/${screen}`, theme);
      await expect(page).toHaveScreenshot(`${screen}-${theme}.png`);
    });
  }
}

/** Scrolls only the details pane, so the heading sits below its header. */
async function scrollDetailsTo(page: Page, heading: string): Promise<void> {
  await page.getByRole("heading", { name: heading }).evaluate((element) => {
    const pane = element.closest('[data-area="details"]');
    if (pane !== null) {
      pane.scrollTop +=
        element.getBoundingClientRect().top -
        pane.getBoundingClientRect().top -
        56;
    }
  });
}

test("04-details, extensions", async ({ page }) => {
  await openGallery(page, "screens/04-details", "light");
  await scrollDetailsTo(page, "Extensions");
  await expect(page).toHaveScreenshot("04-details-extensions-light.png");
});

test("10-csr-details, extensions and identifiers", async ({ page }) => {
  await openGallery(page, "screens/10-csr-details", "light");
  await scrollDetailsTo(page, "Requested extensions");
  await expect(page).toHaveScreenshot("10-csr-details-lower-light.png");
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
