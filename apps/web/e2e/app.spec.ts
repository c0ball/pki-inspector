// SPDX-License-Identifier: Apache-2.0
import { devices, expect, test } from "@playwright/test";
import { resolveBuildInfo } from "../config/build-info.ts";
import { allowedInlineStyles } from "../config/security-headers.ts";
import { trackCspViolations, trackErrors } from "./support.ts";

test.describe("app shell", () => {
  test("loads without CSP violations or errors and sends no requests after loading", async ({
    page,
  }) => {
    const errors = trackErrors(page);
    const cspViolations = await trackCspViolations(page);

    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Input and inventory" }),
    ).toBeVisible();
    await page.waitForLoadState("networkidle");

    const lateRequests: string[] = [];
    page.on("request", (request) => {
      lateRequests.push(request.url());
    });

    await page.getByRole("radio", { name: "Dark" }).click();
    await page.getByRole("radio", { name: "Deutsch" }).click();
    await page.getByRole("button", { name: "Über" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await page.waitForTimeout(300);

    expect(lateRequests).toEqual([]);
    expect(await cspViolations()).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("shows the build's version and commit in the footer", async ({
    page,
  }) => {
    await page.goto("/");
    // The container's build knows its commit even where git does not run,
    // so the About dialog of the same build is the reference.
    await page.getByRole("button", { name: "About" }).click();
    const commit =
      (await page.getByRole("dialog").locator("code").textContent()) ?? "";
    await page.keyboard.press("Escape");

    const { version } = resolveBuildInfo();
    await expect(page.getByRole("contentinfo")).toHaveText(
      /^[0-9a-f]{12}$/u.test(commit)
        ? `Version ${version} (${commit.slice(0, 7)})`
        : `Version ${version}`,
    );
  });

  test("keeps language and theme after a reload", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("radio", { name: "Dark" }).click();
    await page.getByRole("radio", { name: "Deutsch" }).click();

    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Eingabe und Bestand" }),
    ).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.locator("html")).toHaveAttribute("lang", "de");
  });

  test("is fully usable with the keyboard", async ({ page, browserName }) => {
    // Safari on macOS moves focus only between form fields with plain Tab.
    const tab =
      browserName === "webkit" && process.platform === "darwin"
        ? "Alt+Tab"
        : "Tab";
    await page.goto("/");

    await page.keyboard.press(tab);
    await expect(
      page.getByRole("link", { name: "Skip to main content" }),
    ).toBeFocused();

    const about = page.getByRole("button", { name: "About" });
    for (let step = 0; step < 10; step += 1) {
      if (
        await about.evaluate((element) => element === document.activeElement)
      ) {
        break;
      }
      await page.keyboard.press(tab);
    }
    await expect(about).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("dialog", { name: "About PKI Inspector" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(about).toBeFocused();
  });
});

test.describe("browser language", () => {
  test.use({ locale: "de-DE" });

  test("a German browser gets the German interface", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Eingabe und Bestand" }),
    ).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "de");
  });
});

test.describe("mobile WebKit", () => {
  const { defaultBrowserType: _browser, ...iPhone } = devices["iPhone 15"];
  test.use(iPhone);
  test.skip(
    ({ browserName }) => browserName !== "webkit",
    "iOS emulation needs WebKit",
  );

  test("opening a dialog injects only the allowed inline style", async ({
    page,
  }) => {
    const cspViolations = await trackCspViolations(page);
    // React Aria detects iOS by navigator.platform, which the emulation keeps.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "platform", { get: () => "iPhone" });
    });
    await page.goto("/");
    await page.getByRole("button", { name: "About" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    const inlineStyles = await page
      .locator("style")
      .evaluateAll((elements) =>
        elements.map((element) => element.textContent),
      );
    // Proves the mobile code path ran, so its hash is really exercised.
    expect(inlineStyles).toContain(allowedInlineStyles.preventScroll);
    expect(await cspViolations()).toEqual([]);
  });
});
