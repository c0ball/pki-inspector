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

/** Starts the app and records every request after loading. */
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

const chain = (page: Page) => page.locator('[data-area="graph"]');
const details = (page: Page) => page.locator('[data-area="details"]');

test.describe("chain", () => {
  test("a Vault response after a CA rotation shows the missing issuer and the issuing_ca, offline and within the CSP", async ({
    page,
  }) => {
    const { requests, errors, cspViolations } = await start(page);
    await chooseFiles(page, "broken/vault-rotation/response.json");
    await expect(chain(page).getByText("1 path, issuer missing")).toBeVisible();
    await expect(chain(page).getByText("Rotation Issuing CA 2")).toBeVisible();
    await expect(
      chain(page).getByText("Missing", { exact: true }),
    ).toBeVisible();
    await expect(
      chain(page).getByText(/Named as issuing_ca, but did not sign/),
    ).toBeVisible();
    await expect(
      chain(page).getByText("Signature not checkable, issuer missing"),
    ).toBeVisible();
    expect(await cspViolations()).toEqual([]);
    expect(requests).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("a cross-signed intermediate shows a branch beside the preferred path", async ({
    page,
  }) => {
    await start(page);
    await chooseFiles(page, "algorithms/cross-signed/bundle.pem");
    await expect(
      chain(page).getByText("2 paths, preferred path marked"),
    ).toBeVisible();
    await expect(
      chain(page).getByText("Preferred path", { exact: true }),
    ).toBeVisible();
    await expect(
      chain(page).getByText("Path 2", { exact: true }),
    ).toBeVisible();
    await expect(
      chain(page).getByText("also issues cross.example.test"),
    ).toBeVisible();
    await chain(page)
      .getByRole("button", { name: /^Cross Root B/ })
      .click();
    await expect(
      details(page).getByRole("heading", { name: "Cross Root B" }),
    ).toBeVisible();
    // The chain keeps its anchor while the selection is shown in it.
    await expect(
      chain(page).getByRole("button", { name: /^cross\.example\.test/ }),
    ).toBeVisible();
  });

  test("the chain is usable with the keyboard alone", async ({ page }) => {
    await start(page);
    await chooseFiles(page, "algorithms/ec-p256/chain.pem");
    const root = chain(page).getByRole("button", {
      name: /Algorithms EC-P256 Root/,
    });
    await expect(root).toBeVisible();
    await root.focus();
    await expect(root).toBeFocused();
    await page.keyboard.press("ArrowDown");
    const intermediate = chain(page).getByRole("button", {
      name: /Algorithms EC-P256 Intermediate/,
    });
    await expect(intermediate).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(
      details(page).getByRole("heading", {
        name: "Algorithms EC-P256 Intermediate",
      }),
    ).toBeVisible();
    await expect(intermediate).toHaveAttribute("aria-current", "true");
    await page.keyboard.press("ArrowUp");
    await expect(root).toBeFocused();
    await page.keyboard.press(" ");
    await expect(
      details(page).getByRole("heading", { name: "Algorithms EC-P256 Root" }),
    ).toBeVisible();
  });
});
