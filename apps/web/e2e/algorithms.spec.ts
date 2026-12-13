// SPDX-License-Identifier: Apache-2.0
import { expect, test, type Page } from "@playwright/test";
import { addCorpusFiles, trackCspViolations, trackErrors } from "./support.ts";

const P256 = /CA key on P-256: Chrome and Microsoft withdraw trust/u;
const SUSPECTED = /Key on a curve under suspicion/u;

/** Without preset preferences, so a reload keeps what the app stored. */
async function start(page: Page) {
  const errors = trackErrors(page);
  const cspViolations = await trackCspViolations(page);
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

const findingRows = (page: Page, name: RegExp) =>
  page.locator('[data-area="findings"]').getByRole("button", { name });

test.describe("algorithm findings (sprint 9)", () => {
  test("P-256 CAs are reported; the precautionary switch adds findings and survives a reload, within the CSP", async ({
    page,
  }) => {
    const { requests, errors, cspViolations } = await start(page);
    await addCorpusFiles(page, "algorithms/ec-p256/chain.pem");
    await expect(findingRows(page, P256)).toHaveCount(2);
    await expect(findingRows(page, SUSPECTED)).toHaveCount(0);

    // The visible label switches it, as a person would.
    await page.getByText("Precautionary checks", { exact: true }).click();
    const control = page.getByRole("switch", { name: "Precautionary checks" });
    await expect(control).toBeChecked();
    await expect(findingRows(page, SUSPECTED)).toHaveCount(3);

    await page.reload();
    await expect(control).toBeChecked();
    // Loading the page again is no request of the app.
    await page.waitForLoadState("networkidle");
    requests.length = 0;
    await addCorpusFiles(page, "algorithms/ec-p256/chain.pem");
    await expect(findingRows(page, SUSPECTED)).toHaveCount(3);

    await page.getByText("Precautionary checks", { exact: true }).click();
    await expect(control).not.toBeChecked();
    await expect(findingRows(page, SUSPECTED)).toHaveCount(0);

    expect(await cspViolations()).toEqual([]);
    expect(errors).toEqual([]);
    expect(requests).toEqual([]);
  });

  test("the popover explains the checks, and a source link opens a new tab while the app sends nothing", async ({
    page,
    context,
  }) => {
    const { requests, cspViolations } = await start(page);
    // The new tab's request is answered here; the test never goes online.
    await context.route("https://csrc.nist.gov/**", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: "<title>NIST IR 8547</title>",
      }),
    );
    await page
      .getByRole("button", { name: "Explain precautionary checks" })
      .click();
    const dialog = page.getByRole("dialog", { name: "Precautionary checks" });
    await expect(dialog.getByText(/Guidance as of 13 Dec 2026/u)).toBeVisible();

    const popup = page.waitForEvent("popup");
    await dialog
      .getByRole("link", { name: "NIST IR 8547 (opens in a new tab)" })
      .click();
    const tab = await popup;
    await tab.waitForLoadState();
    expect(tab.url()).toBe("https://csrc.nist.gov/pubs/ir/8547/final");
    expect(await tab.evaluate(() => document.referrer)).toBe("");
    expect(await cspViolations()).toEqual([]);
    expect(requests).toEqual([]);
  });

  test("the mark in the details opens the finding", async ({ page }) => {
    await start(page);
    await addCorpusFiles(page, "algorithms/ec-p256/chain.pem");
    await page
      .getByRole("option", { name: /Algorithms EC-P256 Intermediate/u })
      .click();
    await page
      .locator('[data-area="details"]')
      .getByRole("button", { name: /^Chrome distrust from 15 Mar 2027/u })
      .click();
    await expect(
      findingRows(page, /CA key on P-256.*Algorithms EC-P256 Intermediate/u),
    ).toHaveAttribute("aria-expanded", "true");
  });
});
