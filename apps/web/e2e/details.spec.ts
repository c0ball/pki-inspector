// SPDX-License-Identifier: Apache-2.0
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

/** Opens the check time dialog and checks at day `day` of `month`. */
async function checkAt(page: Page, month: string, day: string): Promise<void> {
  await page.getByRole("button", { name: /^Check at / }).click();
  const dialog = page.getByRole("dialog");
  while (!(await dialog.getByRole("heading", { name: month }).isVisible())) {
    // React Aria adds a second, hidden "Next" for screen readers in the grid.
    await dialog.locator('button[slot="next"]').click();
  }
  await dialog.getByRole("grid").getByText(day, { exact: true }).click();
  await dialog.getByRole("button", { name: "Check at this time" }).click();
  await expect(dialog).toHaveCount(0);
}

test.describe("parser and details", () => {
  test("a certificate shows its details in English and German, offline and within the CSP", async ({
    page,
  }) => {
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

    await chooseFiles(page, "algorithms/ec-p256/chain.pem");
    await page
      .getByRole("option", { name: /ec-p256\.algorithms\.example\.test/ })
      .click();
    const details = page.locator('[data-area="details"]');
    await expect(
      details.getByRole("heading", { name: "ec-p256.algorithms.example.test" }),
    ).toBeVisible();
    await expect(details.getByText("Subject Alternative Names")).toBeVisible();
    await expect(
      details.getByText("Issued by Algorithms EC-P256 Intermediate"),
    ).toBeVisible();
    await expect(details.getByText("ECDSA P-256")).toBeVisible();

    await page.getByRole("radio", { name: "Deutsch" }).click();
    await expect(details.getByText("Laufzeit", { exact: true })).toBeVisible();
    await expect(
      details.getByText("Ausgestellt von Algorithms EC-P256 Intermediate"),
    ).toBeVisible();
    await expect(
      details.getByText("Erweiterungen", { exact: true }),
    ).toBeVisible();

    expect(requests).toEqual([]);
    expect(await cspViolations()).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("the check time switches the traffic light", async ({ page }) => {
    const cspViolations = await trackCspViolations(page);
    await presetPreferences(page, { theme: "light", locale: "en" });
    await page.goto("/");
    // Valid from 1 Jan 2026 to 11 Jun 2027.
    await chooseFiles(page, "broken/validity-expires-soon/leaf.pem");
    const option = page.getByRole("option", {
      name: /validity-expires-soon\.example\.test/,
    });
    await expect(option).toContainText("valid until");

    await checkAt(page, "June 2027", "5");
    await expect(option).toContainText(/expires in [56] days/);
    await expect(page.getByText("Certificate expires soon")).toBeVisible();

    await checkAt(page, "July 2027", "15");
    await expect(option).toContainText("expired");
    await expect(page.getByText("Certificate expired")).toBeVisible();

    await page.getByRole("button", { name: /^Check at / }).click();
    await page.getByRole("button", { name: "Now" }).click();
    await expect(option).toContainText("valid until");
    expect(await cspViolations()).toEqual([]);
  });

  test("keys of every MVP algorithm are imported in the worker", async ({
    page,
  }) => {
    await presetPreferences(page, { theme: "light", locale: "en" });
    await page.goto("/");
    await chooseFiles(
      page,
      "algorithms/rsa-2048/key-pkcs1.pem",
      // EC without its public key: the worker derives it (S-03-3, R1).
      "algorithms/ec-p256/key-sec1-without-public.pem",
      "algorithms/ed25519/key-pkcs8.pem",
    );
    for (const name of [
      /RSA 2048, private key/,
      /EC P-256, private key/,
      /Ed25519, private key/,
    ]) {
      await expect(page.getByRole("option", { name })).toContainText(
        ", imported",
      );
    }
    await page.getByRole("option", { name: /EC P-256, private key/ }).click();
    await expect(page.getByText("Public key derived")).toBeVisible();
  });

  test("the calendar is labelled in English and German after the locale plugin (S-04-10)", async ({
    page,
  }) => {
    const cspViolations = await trackCspViolations(page);
    for (const [locale, previous, next, hour] of [
      ["en", "Previous", "Next", /^hour/],
      ["de", "Zurück", "Weiter", /^Stunde/],
    ] as const) {
      await presetPreferences(page, { theme: "light", locale });
      await page.goto("/");
      await chooseFiles(page, "broken/validity-expires-soon/leaf.pem");
      await page
        .getByRole("button", { name: /^(Check at|Prüfen am) / })
        .click();
      const dialog = page.getByRole("dialog");
      await expect(dialog.locator('button[slot="previous"]')).toHaveAttribute(
        "aria-label",
        previous,
      );
      await expect(dialog.locator('button[slot="next"]')).toHaveAttribute(
        "aria-label",
        next,
      );
      await expect(dialog.getByRole("spinbutton").first()).toHaveAttribute(
        "aria-label",
        hour,
      );
    }
    expect(await cspViolations()).toEqual([]);
  });
});
