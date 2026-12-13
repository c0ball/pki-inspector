// SPDX-License-Identifier: Apache-2.0
import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";

/**
 * Visual regression tests (S-01b-9): Chromium only, light and dark, always
 * in the pinned container (config/visual-image.ts). Run through
 * `pnpm visual` / `pnpm visual:update`, which start the container.
 * Baselines of the mockups are the pictures in docs/design/mockups; all
 * other baselines live next to the tests.
 */
const isCI = process.env.CI !== undefined;
const repoRoot = join(import.meta.dirname, "..", "..");

/**
 * Footer and About dialog show the build's commit. A fixed one keeps the
 * screenshots from changing with every commit; it also spares git, which
 * refuses the checkout owned by another user inside the container.
 */
const commit = "APP_COMMIT=0123456789ab";

export default defineConfig({
  testDir: "./e2e/visual",
  testMatch: "**/*.visual.ts",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: 0,
  reporter: isCI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    ...devices["Desktop Chrome"],
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    locale: "en-US",
    timezoneId: "UTC",
  },
  expect: {
    toHaveScreenshot: {
      // Anti-aliasing differs slightly between runs; layouts may not.
      maxDiffPixelRatio: 0.002,
      animations: "disabled",
      caret: "hide",
      scale: "css",
    },
  },
  projects: [
    {
      name: "mockups",
      testMatch: "screens.visual.ts",
      snapshotPathTemplate: join(repoRoot, "docs/design/mockups/{arg}{ext}"),
    },
    {
      name: "components",
      testIgnore: "screens.visual.ts",
      snapshotPathTemplate: "{testDir}/__screenshots__/{arg}{ext}",
    },
  ],
  webServer: [
    {
      command: `${commit} pnpm build && pnpm preview`,
      url: "http://127.0.0.1:4173",
      reuseExistingServer: !isCI,
      timeout: 180_000,
    },
    {
      command: `${commit} pnpm design:build && pnpm design:preview`,
      url: "http://127.0.0.1:4174",
      reuseExistingServer: !isCI,
      timeout: 180_000,
    },
  ],
});
