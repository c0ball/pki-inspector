// SPDX-License-Identifier: Apache-2.0
import { expect, test } from "@playwright/test";
import {
  addCorpusFiles,
  openInForeignFrame,
  serveWithoutSecurityHeaders,
  trackCspViolations,
  trackErrors,
  tryRequests,
} from "./support.ts";

/**
 * GitHub Pages and other static hosts send no security headers (S-08-4).
 * These tests strip them from every response, so only the meta CSP and the
 * frame guard protect the app.
 */
test.describe("static hosting without security headers", () => {
  test("the app analyses inputs, and the meta CSP still blocks every request, in the worker too", async ({
    page,
    baseURL,
  }) => {
    const appUrl = new URL("/", baseURL).href;
    await serveWithoutSecurityHeaders(page, appUrl);
    const errors = trackErrors(page);
    const cspViolations = await trackCspViolations(page);

    const workerStarted = page.waitForEvent("worker");
    const response = await page.goto(appUrl);
    const worker = await workerStarted;
    expect(response?.headers()["content-security-policy"]).toBeUndefined();
    expect(response?.headers()["x-frame-options"]).toBeUndefined();

    await addCorpusFiles(page, "algorithms/ec-p256/chain.pem");
    await page
      .getByRole("option", { name: /^ec-p256\.algorithms\.example\.test/u })
      .click();
    await expect(
      page.locator('[data-area="details"]').getByText("Signature valid"),
    ).toHaveCount(2);
    expect(await cspViolations()).toEqual([]);
    expect(errors).toEqual([]);

    // connect-src 'none' comes from the meta tag alone and blocks even the
    // app's own origin. The worker inherits it through its blob: module
    // (S-08-11); loaded from its own URL it would have no policy here.
    expect(await tryRequests(page, worker)).toEqual({
      page: "blocked",
      worker: "blocked",
    });
    expect(await cspViolations()).toEqual([
      expect.stringMatching(/^connect-src/u),
    ]);
  });

  test("inside a frame of another site the app does not start and offers to open it directly", async ({
    page,
    baseURL,
  }) => {
    const appUrl = new URL("/", baseURL).href;
    await serveWithoutSecurityHeaders(page, appUrl);
    await openInForeignFrame(page, appUrl);

    const frame = page.frameLocator('iframe[title="Embedded app"]');
    await expect(
      frame.getByRole("heading", {
        name: "PKI Inspector can’t run inside another page",
      }),
    ).toBeVisible();
    const link = frame.getByRole("link", {
      name: "Open PKI Inspector directly",
    });
    await expect(link).toHaveAttribute("href", appUrl);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(
      frame.getByRole("heading", { name: "Input and inventory" }),
    ).toHaveCount(0);
    await expect(frame.locator('input[type="file"]')).toHaveCount(0);
  });
});
