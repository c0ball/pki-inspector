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
async function start(page: Page): Promise<{
  readonly requests: string[];
  readonly errors: string[];
  readonly cspViolations: () => Promise<string[]>;
}> {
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

/** The MVP algorithms of S-04-2; every chain must verify in every browser. */
const algorithms = [
  "rsa-2048",
  "rsa-3072",
  "rsa-4096",
  "rsa-pss",
  "ec-p256",
  "ec-p384",
  "ec-p521",
  "ed25519",
] as const;

test.describe("analysis", () => {
  test("signatures of every MVP algorithm verify, offline and within the CSP", async ({
    page,
  }) => {
    const { requests, errors, cspViolations } = await start(page);
    await chooseFiles(
      page,
      ...algorithms.map((algorithm) => `algorithms/${algorithm}/chain.pem`),
    );
    await expect(page.getByText("24 objects")).toBeVisible();
    for (const algorithm of algorithms) {
      await page
        .getByRole("option", {
          name: new RegExp(`^${algorithm}\\.algorithms\\.example\\.test`, "u"),
        })
        .click();
      await expect(
        details(page).getByText("Signature valid").first(),
        algorithm,
      ).toBeVisible();
      await expect(details(page).getByText("Signature valid")).toHaveCount(2);
    }
    await expect(findings(page).getByText(/^SIG\./u)).toHaveCount(0);
    expect(await cspViolations()).toEqual([]);
    expect(requests).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("RSA 1024 verifies everywhere; RSA 8192 verifies or is reported as not checkable, never invalid", async ({
    page,
  }, testInfo) => {
    await start(page);
    await chooseFiles(page, "algorithms/rsa-sizes/chain.pem");
    await expect(page.getByText("3 objects")).toBeVisible();
    await expect(findings(page).getByText(/checked at/u)).toBeVisible();
    // WebKit on macOS cannot import RSA keys of 8192 bits (sprint 4 check).
    const rows = await findings(page)
      .getByRole("button", { name: /SIG\./u })
      .allInnerTexts();
    testInfo.annotations.push({
      type: "rsa-sizes",
      description:
        rows.length === 0
          ? "all valid"
          : rows.map((row) => row.replaceAll("\n", " ")).join("; "),
    });
    for (const row of rows) {
      expect(row).toContain("SIG.UNSUPPORTED");
      expect(row).toContain("Root 8192");
    }
    await page
      .getByRole("option", { name: /^rsa-sizes\.algorithms\.example\.test/u })
      .click();
    await expect(details(page).getByText("Signature valid")).toHaveCount(2);
  });

  test("a Vault response after a CA rotation shows that issuing_ca did not issue the certificate", async ({
    page,
  }) => {
    const { requests, cspViolations } = await start(page);
    await chooseFiles(page, "broken/vault-rotation/response.json");
    const finding = findings(page).getByRole("button", {
      name: /issuing_ca did not issue the certificate/,
    });
    await expect(finding).toBeVisible();
    await expect(finding).toContainText("VAULT.ISSUING_CA_NOT_ISSUER");
    await finding.click();
    await expect(
      details(page).getByRole("heading", { name: "rotation.example.test" }),
    ).toBeVisible();
    await expect(
      details(page).getByText("Signature not checkable, issuer missing"),
    ).toBeVisible();

    const filter = findings(page).getByRole("radiogroup", {
      name: "Show findings",
    });
    await filter.getByRole("radio", { name: /Warnings/ }).click();
    await expect(finding).toHaveCount(0);
    await expect(
      findings(page).getByRole("button", {
        name: /Issuer not in the inventory/,
      }),
    ).toBeVisible();
    await filter.getByRole("radio", { name: /All/ }).click();
    await expect(finding).toBeVisible();
    expect(await cspViolations()).toEqual([]);
    expect(requests).toEqual([]);
  });

  test("50 certificates are analysed quickly (S-04-15)", async ({
    page,
  }, testInfo) => {
    await start(page);
    const started = Date.now();
    await chooseFiles(page, "perf/fifty-certificates/bundle.pem");
    await expect(page.getByText("50 objects")).toBeVisible();
    await expect(findings(page).getByText(/checked at/u)).toBeVisible();
    // The chain of the automatically selected leaf is shown too (S-05-6).
    await expect(
      page.locator('[data-area="graph"]').getByText("1 path, complete"),
    ).toBeVisible();
    const elapsed = Date.now() - started;
    testInfo.annotations.push({
      type: "perf",
      description: `${String(elapsed)} ms until the analysis is shown`,
    });
    // Includes reading, the worker round trip and rendering; S-04-15 asks
    // for under 1 s for the analysis itself and allows 3 s on CI runners.
    expect(elapsed).toBeLessThan(3000);
  });
});
