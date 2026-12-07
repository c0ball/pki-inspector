// SPDX-License-Identifier: Apache-2.0
import { expect, test } from "@playwright/test";
import { securityHeaders, serializeCsp } from "../config/security-headers.ts";
import { isContainerTarget } from "./support.ts";

function expectSecurityHeaders(
  headers: Record<string, string>,
  what: string,
): void {
  for (const [name, value] of Object.entries(securityHeaders())) {
    expect(headers[name.toLowerCase()], `${name} on ${what}`).toBe(value);
  }
}

test.describe("security headers", () => {
  test("index.html, assets and the worker script carry every security header", async ({
    page,
    request,
  }) => {
    const workerUrl = new Promise<string>((resolve) => {
      page.on("worker", (worker) => {
        resolve(worker.url());
      });
    });

    const response = await page.goto("/");
    expect(response).not.toBeNull();
    expectSecurityHeaders(response?.headers() ?? {}, "index.html");

    const scriptSrc = await page
      .locator('script[type="module"]')
      .first()
      .getAttribute("src");
    expect(scriptSrc).not.toBeNull();
    const asset = await request.get(new URL(scriptSrc ?? "", page.url()).href);
    expect(asset.ok()).toBe(true);
    expectSecurityHeaders(asset.headers(), "asset");

    const worker = await request.get(await workerUrl);
    expect(worker.ok()).toBe(true);
    expectSecurityHeaders(worker.headers(), "worker script");

    if (isContainerTarget) {
      expect(response?.headers()["cache-control"]).toBe("no-cache");
      expect(asset.headers()["cache-control"]).toContain("immutable");
      expect(response?.headers().server).toBe("nginx");
    }
  });

  test("the meta CSP equals the header CSP without frame-ancestors", async ({
    page,
  }) => {
    const response = await page.goto("/");
    const headerCsp = response?.headers()["content-security-policy"];
    const metaCsp = await page
      .locator('meta[http-equiv="Content-Security-Policy"]')
      .getAttribute("content");
    expect(headerCsp).toBe(serializeCsp({ forMeta: false }));
    expect(metaCsp).toBe(serializeCsp({ forMeta: true }));
  });

  test("third-party notices are served", async ({ request }) => {
    const notices = await request.get("THIRD-PARTY-NOTICES.txt");
    expect(notices.ok()).toBe(true);
    const text = await notices.text();
    expect(text).toContain("PKI Inspector: third-party software notices");
    expect(text).toMatch(/^react \d+\.\d+\.\d+$/mu);
  });
});
