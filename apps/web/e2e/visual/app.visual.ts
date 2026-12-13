// SPDX-License-Identifier: Apache-2.0
import { expect, test } from "@playwright/test";
import {
  addCorpusFiles,
  fillInventory,
  fixCheckTime,
  openInForeignFrame,
  presetPreferences,
  serveWithoutSecurityHeaders,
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

  test(`framed notice, ${theme}`, async ({ page }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await serveWithoutSecurityHeaders(page, appUrl);
    await openInForeignFrame(page, appUrl);
    const frame = page.frameLocator('iframe[title="Embedded app"]');
    await expect(
      frame.getByRole("heading", { name: /can’t run inside another page/u }),
    ).toBeVisible();
    await frame.locator("body").evaluate(() => document.fonts.ready);
    await expect(page).toHaveScreenshot(`app-framed-${theme}.png`);
  });

  test(`precautionary checks on, ${theme}`, async ({ page }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto(appUrl);
    await addCorpusFiles(page, "algorithms/ec-p256/chain.pem");
    await fixCheckTime(page);
    await page.getByText("Precautionary checks", { exact: true }).click();
    await page
      .getByRole("button", { name: /Key on a curve under suspicion/u })
      .first()
      .click();
    await settle(page);
    await expect(page).toHaveScreenshot(`app-precautionary-${theme}.png`);
  });

  test(`precautionary popover, ${theme}`, async ({ page }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto(appUrl);
    await page
      .getByRole("button", { name: "Explain precautionary checks" })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot(
      `app-precautionary-popover-${theme}.png`,
      // The check time is "now" without inputs.
      { mask: [page.getByText(/^checked at /u)] },
    );
  });

  test(`algorithm mark in the details, ${theme}`, async ({ page }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto(appUrl);
    await addCorpusFiles(page, "algorithms/ec-p256/chain.pem");
    await fixCheckTime(page);
    await page
      .getByRole("option", { name: /Algorithms EC-P256 Intermediate/u })
      .click();
    // The marks sit next to the key, further down in the details.
    await page
      .locator('[data-area="details"]')
      .getByRole("heading", { name: "Public key" })
      .scrollIntoViewIfNeeded();
    await settle(page);
    await expect(page).toHaveScreenshot(`app-details-algorithm-${theme}.png`);
  });

  test(`Extract CSR from a P-256 CA, ${theme}`, async ({ page }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto(appUrl);
    await addCorpusFiles(page, "algorithms/ec-p256/chain.pem");
    await fixCheckTime(page);
    await page
      .getByRole("option", { name: /Algorithms EC-P256 Intermediate/u })
      .click();
    await page.getByRole("button", { name: "Extract CSR" }).click();
    await expect(page.getByText("About the key")).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot(`app-csr-algorithm-${theme}.png`);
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

  test(`comparison table, ${theme}`, async ({ page }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto(appUrl);
    await addCorpusFiles(
      page,
      "broken/csr-mismatch/chain.pem",
      "broken/csr-mismatch/request.csr",
      "broken/csr-mismatch/key.pem",
    );
    await fixCheckTime(page);
    await page.getByRole("option", { name: /CSR, / }).click();
    await settle(page);
    await expect(page).toHaveScreenshot(`app-comparison-table-${theme}.png`);
  });

  test(`compare with and key differs, ${theme}`, async ({ page }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto(appUrl);
    await addCorpusFiles(
      page,
      "broken/csr-key-differs/chain.pem",
      "broken/csr-key-differs/request.csr",
      "algorithms/rsa-2048/chain.pem",
    );
    await fixCheckTime(page);
    await page.getByRole("option", { name: /CSR, / }).click();
    await page.getByRole("tab", { name: "Comparison" }).click();
    await settle(page);
    await expect(page).toHaveScreenshot(
      `app-comparison-compare-with-${theme}.png`,
    );
    await page
      .getByRole("button", { name: /^key-differs\.example\.test/ })
      .click();
    await expect(page.getByText("Key differs", { exact: true })).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot(
      `app-comparison-key-differs-${theme}.png`,
    );
  });

  test(`OpenSSL hint, ${theme}`, async ({ page }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto(appUrl);
    await page
      .getByRole("button", { name: "Get a server's chain with OpenSSL" })
      .click();
    await page.getByLabel("Host").fill("intranet.example.org");
    await settle(page);
    await expect(page).toHaveScreenshot(`app-server-chain-hint-${theme}.png`, {
      // Without inputs the check time is "now".
      mask: [page.locator('[data-area="findings"]').getByText(/checked at/)],
    });
  });

  test(`Extract CSR with key, ${theme}`, async ({ page }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto(appUrl);
    await addCorpusFiles(
      page,
      "broken/csr-mismatch/chain.pem",
      "broken/csr-mismatch/key.pem",
    );
    await fixCheckTime(page);
    await page.getByRole("button", { name: "Extract CSR" }).click();
    await expect(page.getByText(/Signed with the private key/)).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot(`app-csr-signed-${theme}.png`, {
      // ECDSA signatures differ on every run.
      mask: [page.getByLabel("mismatch.example.test.csr")],
    });
  });

  test(`ML-DSA details, ${theme}`, async ({ page }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto(appUrl);
    await addCorpusFiles(page, "algorithms/ml-dsa-65/chain.pem");
    await fixCheckTime(page);
    await page
      .getByRole("option", { name: /^ml-dsa-65\.algorithms\.example\.test/u })
      .click();
    // Category and sizes sit with the key, further down (S-10-6).
    await page
      .locator('[data-area="details"]')
      .getByRole("heading", { name: "Public key" })
      .scrollIntoViewIfNeeded();
    await settle(page);
    await expect(page).toHaveScreenshot(`app-details-ml-dsa-${theme}.png`);
  });

  test(`mixed chain with ML-DSA, ${theme}`, async ({ page }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto(appUrl);
    await addCorpusFiles(
      page,
      "algorithms/ml-dsa-mixed/chain-a.pem",
      "algorithms/ml-dsa-mixed/chain-b.pem",
    );
    await fixCheckTime(page);
    await page
      .getByRole("option", { name: /^ml-dsa\.mixed\.example\.test/u })
      .click();
    await settle(page);
    await expect(page).toHaveScreenshot(`app-chain-ml-dsa-mixed-${theme}.png`);
  });

  test(`Extract CSR with an ML-DSA key, ${theme}`, async ({ page }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto(appUrl);
    await addCorpusFiles(
      page,
      "algorithms/ml-dsa-65/chain.pem",
      "algorithms/ml-dsa-65/key-both.pem",
    );
    await fixCheckTime(page);
    await page
      .getByRole("option", { name: /^ml-dsa-65\.algorithms\.example\.test/u })
      .click();
    await page.getByRole("button", { name: "Extract CSR" }).click();
    await expect(page.getByText(/Signed with the private key/u)).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot(`app-csr-ml-dsa-${theme}.png`, {
      // ML-DSA signs with fresh randomness (S-10-4).
      mask: [page.getByLabel("ml-dsa-65.algorithms.example.test.csr")],
    });
  });

  test(`Extract CSR without key, ${theme}`, async ({ page }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto(appUrl);
    await addCorpusFiles(page, "formats/names-csr-config/chain.pem");
    await fixCheckTime(page);
    await page.getByRole("button", { name: "Extract CSR" }).click();
    await expect(page.getByText(/No private key with this/)).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot(`app-csr-config-${theme}.png`);
  });

  test(`finding with source links, ${theme}`, async ({ page }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto(appUrl);
    await addCorpusFiles(
      page,
      "broken/signature-invalid/leaf.pem",
      "broken/signature-invalid/chain.pem",
    );
    await fixCheckTime(page);
    await page
      .getByRole("button", { name: /Signature does not match/ })
      .click();
    await settle(page);
    await expect(page).toHaveScreenshot(`app-finding-links-${theme}.png`);
  });
}
