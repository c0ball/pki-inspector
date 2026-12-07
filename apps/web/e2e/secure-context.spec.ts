// SPDX-License-Identifier: Apache-2.0
import { expect, test } from "@playwright/test";

// A host name other than localhost makes the origin insecure over HTTP. Only
// Chromium can map a name to 127.0.0.1 without touching the system.
test.skip(
  ({ browserName }) => browserName !== "chromium",
  "needs Chromium host mapping",
);
test.use({
  launchOptions: {
    args: ["--host-resolver-rules=MAP pki-inspector.test 127.0.0.1"],
  },
});

test("without a secure context the app explains the fix instead of starting", async ({
  page,
  baseURL,
}) => {
  const url = new URL(baseURL ?? "");
  url.hostname = "pki-inspector.test";
  await page.goto(url.href);

  await expect(
    page.getByRole("heading", { name: "Secure connection required" }),
  ).toBeVisible();
  expect(await page.evaluate(() => window.isSecureContext)).toBe(false);
  await expect(
    page.getByRole("heading", { name: "Input and inventory" }),
  ).toHaveCount(0);
});
