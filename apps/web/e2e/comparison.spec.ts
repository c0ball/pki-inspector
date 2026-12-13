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

/** Inputs with private keys, from Vault, OpenSSL formats and the comparison cases. */
const keyInputs = [
  "vault/v1-issue-json-rsa/response.json",
  "vault/v5-sign-ec/request.key",
  "algorithms/rsa-2048/key-pkcs8.pem",
  "algorithms/ec-p256/key-sec1.pem",
  "algorithms/ed25519/key-pkcs8.pem",
  "broken/csr-mismatch/key.pem",
];

/** Every Base64 line of every private key block in a file. */
function keyLines(file: string): string[] {
  const text = readFileSync(join(corpus, file), "utf8").replaceAll("\\n", "\n");
  const blocks =
    text.match(
      /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/gu,
    ) ?? [];
  return blocks.flatMap((block) =>
    block
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length >= 32 && !line.startsWith("-----")),
  );
}

test.describe("comparison", () => {
  test("a Vault sign response compares CSR, certificate and key, offline and within the CSP", async ({
    page,
  }) => {
    const { requests, errors, cspViolations } = await start(page);
    await chooseFiles(
      page,
      "vault/v5-sign-ec/response.json",
      "vault/v5-sign-ec/request.csr",
      "vault/v5-sign-ec/request.key",
    );
    await page.getByRole("option", { name: /CSR, / }).click();
    await expect(
      details(page).getByRole("tab", { name: "Comparison" }),
    ).toHaveAttribute("aria-selected", "true");
    const table = details(page).getByRole("table", {
      name: "CSR compared with certificate",
    });
    await expect(table.getByText("Same key")).toBeVisible();
    await expect(table.getByText("v5-ec.example.test added")).toBeVisible();
    await expect(
      details(page).getByText("Private key: matches the key in request.key"),
    ).toBeVisible();
    await expect(
      findings(page).getByText("MATCH.SAN_ADDED", { exact: true }),
    ).toBeVisible();
    expect(await cspViolations()).toEqual([]);
    expect(requests).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("a CSR compared by hand reports the different key", async ({ page }) => {
    await start(page);
    await chooseFiles(
      page,
      "broken/csr-key-differs/chain.pem",
      "broken/csr-key-differs/request.csr",
      "algorithms/rsa-2048/chain.pem",
    );
    await page.getByRole("option", { name: /CSR, / }).click();
    await details(page).getByRole("tab", { name: "Comparison" }).click();
    await details(page)
      .getByRole("button", { name: /^key-differs\.example\.test/ })
      .click();
    await expect(details(page).getByText("Key differs")).toBeVisible();
    await expect(
      findings(page).getByText("MATCH.CSR_KEY_DIFFERS", { exact: true }),
    ).toBeVisible();
    await details(page)
      .getByRole("button", { name: "Remove comparison" })
      .click();
    await expect(
      findings(page).getByText("MATCH.CSR_KEY_DIFFERS", { exact: true }),
    ).toHaveCount(0);
  });

  test("no view shows bytes of a private key (S-06-11)", async ({ page }) => {
    await start(page);
    await chooseFiles(page, ...keyInputs);
    await expect(page.getByText(/objects$/u).first()).toBeVisible();
    const lines = keyInputs.flatMap(keyLines);
    expect(lines.length).toBeGreaterThan(20);
    // Open every key, its comparison tab and every finding.
    for (const option of await page
      .getByRole("option", { name: /private key/ })
      .all()) {
      await option.click();
      const tab = details(page).getByRole("tab", { name: "Comparison" });
      if ((await tab.count()) > 0) {
        await tab.click();
      }
    }
    // Rows only: the info button of the precautionary checks also has
    // aria-expanded, and its popover would cover the list.
    for (const row of await findings(page)
      .locator("[data-finding-key] > button")
      .all()) {
      await row.click();
    }
    const html = await page.content();
    for (const line of lines) {
      expect(html.includes(line), line.slice(0, 12)).toBe(false);
    }
  });
});
