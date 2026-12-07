// SPDX-License-Identifier: Apache-2.0
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { presetPreferences, waitForAnimations } from "./support.ts";

const wcagAA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function violations(page: Page): Promise<string[]> {
  const result = await new AxeBuilder({ page }).withTags(wcagAA).analyze();
  return result.violations.map(
    (violation) =>
      `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`,
  );
}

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
}
