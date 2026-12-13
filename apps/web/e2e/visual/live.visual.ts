// SPDX-License-Identifier: Apache-2.0
import { expect, test, type Locator, type Page } from "@playwright/test";
import { openGallery, settle, themes } from "./support.ts";

// The live screens analyse their inputs with the real engine, slow under the
// amd64 emulation of the screenshot container.
test.describe.configure({ timeout: 120_000 });

/**
 * Live screens of the gallery (12 on): the real app with the real engine and
 * corpus files, each brought into its state by the gallery itself. The
 * second entry masks what changes on every run.
 */
const screens: readonly (readonly [string, ((page: Page) => Locator[])?])[] = [
  ["12-openssl-hint"],
  // ECDSA signatures differ on every run.
  ["13a-csr-signed", (page) => [page.getByLabel("mismatch.example.test.csr")]],
  ["13b-csr-config"],
  ["14-finding-sources"],
  ["15-algorithm-marks"],
  ["16-ml-dsa"],
  ["17a-framed"],
  ["17b-insecure-context"],
  // The commit changes with every build.
  ["18-about", (page) => [page.getByRole("dialog").locator("code")]],
];

for (const [screen, mask] of screens) {
  for (const theme of themes) {
    test(`${screen}, ${theme}`, async ({ page }) => {
      await openGallery(page, `screens/${screen}`, theme);
      await page
        .locator('[data-live="ready"]')
        .waitFor({ state: "attached", timeout: 90_000 });
      await settle(page);
      await expect(page).toHaveScreenshot(`live-${screen}-${theme}.png`, {
        mask: mask?.(page) ?? [],
      });
    });
  }
}
