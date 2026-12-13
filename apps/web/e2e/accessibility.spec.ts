// SPDX-License-Identifier: Apache-2.0
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import {
  addCorpusFiles,
  fillInventory,
  fixCheckTime,
  presetPreferences,
  waitForAnimations,
} from "./support.ts";

const wcagAA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function violations(page: Page): Promise<string[]> {
  const result = await new AxeBuilder({ page }).withTags(wcagAA).analyze();
  return result.violations.map(
    (violation) =>
      `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`,
  );
}

test.beforeEach(async ({ page, browserName }) => {
  if (browserName === "firefox") {
    // Playwright's Firefox crashes when a script reads element references
    // such as ariaLabelledByElements after any input action. The app never
    // reads them; without them axe falls back to the aria-labelledby attribute.
    await page.addInitScript(() => {
      for (const name of Object.getOwnPropertyNames(Element.prototype)) {
        if (/^aria\w+Elements?$/.test(name)) {
          Reflect.deleteProperty(Element.prototype, name);
        }
      }
    });
  }
});

for (const theme of ["light", "dark"] as const) {
  test(`no WCAG AA violations in the ${theme} theme (S-01-29)`, async ({
    page,
  }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await waitForAnimations(page);
    expect(await violations(page)).toEqual([]);

    await page.getByRole("button", { name: "About" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await waitForAnimations(page);
    expect(await violations(page)).toEqual([]);
  });

  test(`no WCAG AA violations with a filled inventory in the ${theme} theme`, async ({
    page,
  }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto("/");
    await fillInventory(page);
    await page
      .getByRole("button", { name: /Content cannot be read/ })
      .first()
      .click();
    await waitForAnimations(page);
    expect(await violations(page)).toEqual([]);
  });

  test(`no WCAG AA violations in the details and the check time dialog, ${theme} theme`, async ({
    page,
  }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto("/");
    await addCorpusFiles(
      page,
      "algorithms/ec-p256/chain.pem",
      "algorithms/ec-p256/leaf.csr",
      "algorithms/ec-p256/key-sec1-without-public.pem",
    );
    for (const option of [
      /ec-p256\.algorithms\.example\.test.*Leaf/,
      /CSR/,
      /private key/,
    ]) {
      await page.getByRole("option", { name: option }).first().click();
      await waitForAnimations(page);
      expect(await violations(page)).toEqual([]);
    }
    await fixCheckTime(page);
    await page.getByRole("button", { name: /^Check at / }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await waitForAnimations(page);
    expect(await violations(page)).toEqual([]);
  });

  test(`no WCAG AA violations with chain findings, filters and issuer checks, ${theme} theme`, async ({
    page,
  }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto("/");
    await addCorpusFiles(
      page,
      "broken/vault-rotation/response.json",
      "broken/key-id-mismatch/chain.pem",
    );
    await page.getByRole("option", { name: /key-id\.example\.test/ }).click();
    await page
      .getByRole("button", { name: /issuing_ca did not issue the certificate/ })
      .click();
    await page
      .getByRole("radiogroup", { name: "Show findings" })
      .getByRole("radio", { name: /Errors/ })
      .click();
    await waitForAnimations(page);
    expect(await violations(page)).toEqual([]);
  });

  test(`no WCAG AA violations in the chain with branches, placeholder and boxes, ${theme} theme`, async ({
    page,
  }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto("/");
    await addCorpusFiles(page, "algorithms/four-paths/bundle.pem");
    await page
      .locator('[data-area="graph"]')
      .getByRole("button", { name: "Show 1 more path" })
      .click();
    await waitForAnimations(page);
    expect(await violations(page)).toEqual([]);
    // A reload starts with an empty inventory.
    await page.goto("/");
    await addCorpusFiles(page, "broken/vault-rotation/response.json");
    await expect(
      page.locator('[data-area="graph"]').getByText("1 path, issuer missing"),
    ).toBeVisible();
    await waitForAnimations(page);
    expect(await violations(page)).toEqual([]);
  });

  test(`no WCAG AA violations in the comparison and the OpenSSL hint, ${theme} theme`, async ({
    page,
  }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto("/");
    await page
      .getByRole("button", { name: "Get a server's chain with OpenSSL" })
      .click();
    await page.getByLabel("Host").fill("bad host");
    await waitForAnimations(page);
    expect(await violations(page)).toEqual([]);
    await addCorpusFiles(
      page,
      "broken/csr-mismatch/chain.pem",
      "broken/csr-mismatch/request.csr",
      "broken/csr-mismatch/key.pem",
    );
    await page.getByRole("option", { name: /CSR, / }).click();
    await expect(
      page.getByRole("table", { name: "CSR compared with certificate" }),
    ).toBeVisible();
    await waitForAnimations(page);
    expect(await violations(page)).toEqual([]);
  });

  test(`no WCAG AA violations in the Extract CSR dialog, ${theme} theme`, async ({
    page,
  }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto("/");
    await addCorpusFiles(
      page,
      "broken/csr-mismatch/chain.pem",
      "broken/csr-mismatch/key.pem",
    );
    await page.getByRole("button", { name: "Extract CSR" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByText(/Signed with the private key/)).toBeVisible();
    await waitForAnimations(page);
    expect(await violations(page)).toEqual([]);
    await page.keyboard.press("Escape");
    await page.goto("/");
    await addCorpusFiles(page, "formats/names-csr-config/chain.pem");
    await page.getByRole("button", { name: "Extract CSR" }).click();
    await expect(
      page.getByText("Then run this, with the path of your key:"),
    ).toBeVisible();
    await waitForAnimations(page);
    expect(await violations(page)).toEqual([]);
  });
}

for (const theme of ["light", "dark"] as const) {
  test(`no WCAG AA violations with the precautionary checks and their popover, ${theme} theme`, async ({
    page,
  }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto("/");
    await addCorpusFiles(page, "algorithms/ec-p256/chain.pem");
    await page.getByText("Precautionary checks", { exact: true }).click();
    await page
      .getByRole("button", { name: /CA key on P-256/u })
      .first()
      .click();
    await expect(
      page.getByRole("link", { name: "Chrome (opens in a new tab)" }),
    ).toBeVisible();
    await waitForAnimations(page);
    expect(await violations(page)).toEqual([]);

    await page
      .getByRole("button", { name: "Explain precautionary checks" })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await waitForAnimations(page);
    expect(await violations(page)).toEqual([]);
  });
}

for (const theme of ["light", "dark"] as const) {
  test(`no WCAG AA violations in the details of ML-DSA and its CSR, ${theme} theme`, async ({
    page,
  }) => {
    await presetPreferences(page, { theme, locale: "en" });
    await page.goto("/");
    await addCorpusFiles(
      page,
      "algorithms/ml-dsa-65/chain.pem",
      "algorithms/ml-dsa-65/key-both.pem",
    );
    await page
      .getByRole("option", { name: /^ml-dsa-65\.algorithms\.example\.test/u })
      .click();
    await expect(page.getByText("3 of 5 (FIPS 204)")).toBeVisible();
    await waitForAnimations(page);
    expect(await violations(page)).toEqual([]);

    await page.getByRole("button", { name: "Extract CSR" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await waitForAnimations(page);
    expect(await violations(page)).toEqual([]);
  });
}
