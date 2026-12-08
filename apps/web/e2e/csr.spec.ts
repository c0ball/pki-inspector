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

test.describe("Extract CSR and source links", () => {
  test("a CSR signed with the loaded key downloads as a file, offline and within the CSP", async ({
    page,
  }) => {
    const { requests, errors, cspViolations } = await start(page);
    await chooseFiles(
      page,
      "broken/csr-mismatch/chain.pem",
      "broken/csr-mismatch/key.pem",
    );
    await page.getByRole("button", { name: "Extract CSR" }).click();
    const dialog = page.getByRole("dialog", {
      name: "CSR from this certificate",
    });
    await expect(
      dialog.getByText(/Signed with the private key from key\.pem/),
    ).toBeVisible();
    const download = page.waitForEvent("download");
    await dialog
      .getByRole("button", { name: "Download mismatch.example.test.csr" })
      .click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("mismatch.example.test.csr");
    const text = readFileSync(await file.path(), "utf8");
    expect(text.startsWith("-----BEGIN CERTIFICATE REQUEST-----\n")).toBe(true);
    expect(await cspViolations()).toEqual([]);
    expect(requests).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("without a key the OpenSSL configuration downloads and copies", async ({
    page,
    context,
    browserName,
  }) => {
    const { requests, cspViolations } = await start(page);
    await chooseFiles(page, "formats/names-csr-config/chain.pem");
    await page.getByRole("button", { name: "Extract CSR" }).click();
    const dialog = page.getByRole("dialog", {
      name: "CSR from this certificate",
    });
    const download = page.waitForEvent("download");
    await dialog
      .getByRole("button", { name: "Download names.example.test.cnf" })
      .click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("names.example.test.cnf");
    const text = readFileSync(await file.path(), "utf8");
    expect(text).toContain("[req]\nprompt = no");
    expect(text).toContain(
      "otherName.1 = 1.3.6.1.4.1.311.20.2.3;UTF8:user@names.example.test",
    );
    // Only Chromium lets a test read the clipboard.
    if (browserName === "chromium") {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      await dialog.getByRole("button", { name: "Copy command" }).click();
      const copied = await page.evaluate(() => navigator.clipboard.readText());
      expect(copied).toBe(
        "openssl req -new -key names.example.test.key -config names.example.test.cnf -out names.example.test.csr",
      );
    }
    expect(await cspViolations()).toEqual([]);
    expect(requests).toEqual([]);
  });

  test("a source link opens the RFC in a new tab; the app itself sends nothing", async ({
    page,
    context,
  }) => {
    const { requests } = await start(page);
    // The new tab's request is answered here; the test never goes online.
    await context.route("https://www.rfc-editor.org/**", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: "<title>RFC 5280</title>",
      }),
    );
    await chooseFiles(
      page,
      "broken/signature-invalid/leaf.pem",
      "broken/signature-invalid/chain.pem",
    );
    await page
      .getByRole("button", { name: /Signature does not match/ })
      .click();
    const popup = page.waitForEvent("popup");
    await page
      .getByRole("link", {
        name: "RFC 5280, section 6.1.3 (opens in a new tab)",
      })
      .click();
    const tab = await popup;
    await tab.waitForLoadState();
    expect(tab.url()).toBe(
      "https://www.rfc-editor.org/rfc/rfc5280.html#section-6.1.3",
    );
    // No referrer leaves with the click.
    expect(await tab.evaluate(() => document.referrer)).toBe("");
    expect(requests).toEqual([]);
  });
});
