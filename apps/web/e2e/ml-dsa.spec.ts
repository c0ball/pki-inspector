// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import {
  presetPreferences,
  trackCspViolations,
  trackErrors,
} from "./support.ts";

const corpus = join(import.meta.dirname, "../../../corpus");

async function chooseFiles(page: Page, ...files: string[]): Promise<void> {
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles(files.map((file) => join(corpus, file)));
}

async function start(page: Page) {
  const errors = trackErrors(page);
  const cspViolations = await trackCspViolations(page);
  await presetPreferences(page, { theme: "light", locale: "en" });
  await page.goto("/");
  await expect(page.getByText("Drop files here")).toBeVisible();
  await page.waitForLoadState("networkidle");
  const requests: string[] = [];
  page.on("request", (request) => {
    if (!request.url().startsWith("blob:")) {
      requests.push(request.url());
    }
  });
  return { requests, errors, cspViolations };
}

const details = (page: Page) => page.locator('[data-area="details"]');
const findings = (page: Page) => page.locator('[data-area="findings"]');

/**
 * ML-DSA (sprint 10). Firefox and WebKit have no ML-DSA in WebCrypto; a
 * valid signature there proves the path through the core's library (S-10-2).
 */
test.describe("ML-DSA", () => {
  test("every parameter set and the mixed chains verify, offline and within the CSP", async ({
    page,
  }) => {
    const { requests, errors, cspViolations } = await start(page);
    await chooseFiles(
      page,
      "algorithms/ml-dsa-44/chain.pem",
      "algorithms/ml-dsa-65/chain.pem",
      "algorithms/ml-dsa-87/chain.pem",
      "algorithms/ml-dsa-mixed/chain-a.pem",
      "algorithms/ml-dsa-mixed/chain-b.pem",
    );
    await expect(page.getByText("13 objects")).toBeVisible();
    for (const leaf of [
      "ml-dsa-44.algorithms.example.test",
      "ml-dsa-65.algorithms.example.test",
      "ml-dsa-87.algorithms.example.test",
      "ml-dsa.mixed.example.test",
      "ecdsa.mixed.example.test",
    ]) {
      await page
        .getByRole("option", { name: new RegExp(`^${leaf}`, "u") })
        .click();
      await expect(
        details(page).getByText("Signature valid").first(),
        leaf,
      ).toBeVisible();
    }
    await expect(findings(page).getByText(/^SIG\./u)).toHaveCount(0);
    expect(await cspViolations()).toEqual([]);
    expect(requests).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("a broken ML-DSA signature is reported", async ({ page }) => {
    await start(page);
    await chooseFiles(
      page,
      "broken/ml-dsa-signature-invalid/leaf.pem",
      "broken/ml-dsa-signature-invalid/chain.pem",
    );
    await expect(
      findings(page).getByText("SIG.INVALID", { exact: true }),
    ).toBeVisible();
  });

  test("an ML-DSA key signs the CSR, which downloads as a file", async ({
    page,
  }) => {
    const { requests, errors, cspViolations } = await start(page);
    await chooseFiles(
      page,
      "algorithms/ml-dsa-65/chain.pem",
      "algorithms/ml-dsa-65/key-both.pem",
    );
    await page
      .getByRole("option", { name: /^ml-dsa-65\.algorithms\.example\.test/u })
      .click();
    await page.getByRole("button", { name: "Extract CSR" }).click();
    const dialog = page.getByRole("dialog", {
      name: "CSR from this certificate",
    });
    await expect(
      dialog.getByText(/Signed with the private key from key-both\.pem/u),
    ).toBeVisible();
    const download = page.waitForEvent("download");
    await dialog
      .getByRole("button", {
        name: "Download ml-dsa-65.algorithms.example.test.csr",
      })
      .click();
    const text = readFileSync(await (await download).path(), "utf8");
    expect(text.startsWith("-----BEGIN CERTIFICATE REQUEST-----\n")).toBe(true);
    expect(await cspViolations()).toEqual([]);
    expect(requests).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("a key whose seed and expanded key disagree is not used", async ({
    page,
  }) => {
    await start(page);
    await chooseFiles(page, "broken/ml-dsa-key-inconsistent/key.pem");
    await expect(
      findings(page).getByText("INPUT.UNREADABLE", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("option", { name: /private key/u }),
    ).toHaveCount(0);
  });
});
