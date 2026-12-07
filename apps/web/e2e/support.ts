// SPDX-License-Identifier: Apache-2.0
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";

declare global {
  interface Window {
    __cspViolations?: string[];
  }
}

export const isContainerTarget = process.env.E2E_TARGET === "container";

/** Records CSP violations from the very first script on; returns a reader. */
export async function trackCspViolations(
  page: Page,
): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      window.__cspViolations?.push(
        `${event.violatedDirective} ${event.blockedURI}`,
      );
    });
  });
  return () => page.evaluate(() => window.__cspViolations ?? []);
}

/** Collects console errors and uncaught exceptions of a page. */
export function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });
  page.on("pageerror", (error) => {
    errors.push(error.message);
  });
  return errors;
}

/** Stores preferences the way the app does, before the page loads. */
export async function presetPreferences(
  page: Page,
  preferences: {
    readonly theme: "system" | "light" | "dark";
    readonly locale: "de" | "en";
  },
): Promise<void> {
  await page.addInitScript((state) => {
    localStorage.setItem(
      "pki-inspector.preferences",
      JSON.stringify({ state, version: 1 }),
    );
  }, preferences);
}

/**
 * Waits until no CSS animation or transition runs. Contrast checks during a
 * fade-in measure half-transparent text and fail at random.
 */
export async function waitForAnimations(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (animation) =>
          animation.playState !== "running" ||
          animation.effect?.getComputedTiming().iterations === Infinity,
      ),
  );
}

const corpus = join(import.meta.dirname, "../../../corpus");

/** Corpus inputs that show a full inventory: a Vault response, a repaired chain, a broken block. */
export const inventoryInputs = [
  join(corpus, "vault/v1-issue-json-ec/response.json"),
  join(corpus, "formats/pem-one-line/chain.txt"),
  join(corpus, "formats/unreadable/broken.pem"),
];

/** Loads the inventory inputs through the file input and waits for their cards. */
export async function fillInventory(page: Page): Promise<void> {
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles(inventoryInputs);
  await expect(page.getByRole("region", { name: "broken.pem" })).toBeVisible();
}
