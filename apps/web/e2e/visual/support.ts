// SPDX-License-Identifier: Apache-2.0
import type { Page } from "@playwright/test";

export const themes = ["light", "dark"] as const;
export type Theme = (typeof themes)[number];

export const galleryUrl = "http://127.0.0.1:4174";
export const appUrl = "http://127.0.0.1:4173";

/** Opens a gallery page with a fixed theme and waits for fonts. */
export async function openGallery(
  page: Page,
  route: string,
  theme: Theme,
  lang: "en" | "de" = "en",
): Promise<void> {
  await page.goto(`${galleryUrl}/?theme=${theme}&lang=${lang}#/${route}`);
  await settle(page);
}

/** Waits for fonts and for running animations or transitions that end. */
export async function settle(page: Page): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() =>
    document.getAnimations().every(
      (animation) =>
        animation.playState !== "running" ||
        // Endless animations such as a spinner never finish.
        animation.effect?.getComputedTiming().iterations === Infinity,
    ),
  );
}
