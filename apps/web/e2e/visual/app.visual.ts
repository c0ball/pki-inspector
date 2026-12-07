// SPDX-License-Identifier: Apache-2.0
import { expect, test } from "@playwright/test";
import {
  addCorpusFiles,
  fillInventory,
  fixCheckTime,
  presetPreferences,
} from "../support.ts";
import { appUrl, settle, themes } from "./support.ts";

// Setting the check time goes through the calendar, slow under the amd64
// emulation of the screenshot container.
test.describe.configure({ timeout: 120_000 });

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

  test(`filled inventory, ${theme}`, async ({ page }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto(appUrl);
    await fillInventory(page);
    await fixCheckTime(page);
    await page
      .getByRole("button", { name: /Content cannot be read/ })
      .first()
      .click();
    await settle(page);
    await expect(page).toHaveScreenshot(`app-inventory-${theme}.png`);
  });

  for (const [name, files, option] of [
    ["certificate", ["algorithms/ec-p256/chain.pem"], /ec-p256\.algorithms/],
    ["csr", ["algorithms/rsa-2048/leaf.csr"], /rsa-2048\.algorithms/],
    ["key", ["algorithms/ec-p256/key-sec1-without-public.pem"], /private key/],
  ] as const) {
    test(`${name} details, ${theme}`, async ({ page }) => {
      await presetPreferences(page, { theme, locale: "en" });
      await page.goto(appUrl);
      await addCorpusFiles(page, ...files);
      await fixCheckTime(page);
      await page.getByRole("option", { name: option }).first().click();
      await settle(page);
      await expect(page).toHaveScreenshot(`app-details-${name}-${theme}.png`);
    });
  }

  test(`check time dialog, ${theme}`, async ({ page }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto(appUrl);
    await addCorpusFiles(page, "broken/validity-expires-soon/leaf.pem");
    await fixCheckTime(page);
    await page.getByRole("button", { name: /^Check at / }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot(`app-check-time-${theme}.png`);
  });

  test(`analysis findings with a filter, ${theme}`, async ({ page }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto(appUrl);
    await addCorpusFiles(page, "broken/vault-rotation/response.json");
    await fixCheckTime(page);
    await page
      .getByRole("button", { name: /issuing_ca did not issue the certificate/ })
      .click();
    await page
      .getByRole("radiogroup", { name: "Show findings" })
      .getByRole("radio", { name: /Errors/ })
      .click();
    await settle(page);
    await expect(page).toHaveScreenshot(`app-analysis-findings-${theme}.png`);
  });

  test(`issuer checks in the details, ${theme}`, async ({ page }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto(appUrl);
    await addCorpusFiles(page, "broken/key-id-mismatch/chain.pem");
    await fixCheckTime(page);
    await page.getByRole("option", { name: /key-id\.example\.test/ }).click();
    // The section sits below the fold of the details panel.
    await page
      .locator('[data-area="details"]')
      .getByText("Key ID differs")
      .evaluate((element) => {
        element.scrollIntoView({ block: "center" });
      });
    await settle(page);
    await expect(page).toHaveScreenshot(`app-analysis-issuers-${theme}.png`);
  });

  for (const [name, files, option] of [
    ["cross-signed", ["algorithms/cross-signed/bundle.pem"], null],
    ["vault-rotation", ["broken/vault-rotation/response.json"], null],
    [
      "key-rollover",
      [
        "broken/key-rollover/leaf.pem",
        "broken/key-rollover/link.pem",
        "broken/key-rollover/root-old.pem",
        "broken/key-rollover/root-new.pem",
      ],
      null,
    ],
    [
      "cycle",
      [
        "broken/cycle/leaf.pem",
        "broken/cycle/ca-a.pem",
        "broken/cycle/ca-b.pem",
      ],
      null,
    ],
    [
      "depth-limit",
      ["broken/depth-limit/chain.pem", "broken/depth-limit/top.pem"],
      null,
    ],
    ["ca", ["broken/vault-rotation/response.json"], /^Rotation Root/],
  ] as const) {
    test(`chain: ${name}, ${theme}`, async ({ page }) => {
      await presetPreferences(page, { theme, locale: "en" });
      await page.goto(appUrl);
      await addCorpusFiles(page, ...files);
      await fixCheckTime(page);
      if (option !== null) {
        await page.getByRole("option", { name: option }).first().click();
      }
      await settle(page);
      await expect(page).toHaveScreenshot(`app-chain-${name}-${theme}.png`);
    });
  }
}
