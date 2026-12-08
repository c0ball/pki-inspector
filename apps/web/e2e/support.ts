// SPDX-License-Identifier: Apache-2.0
import { join } from "node:path";
import { expect, type Page, type Worker } from "@playwright/test";
import { securityHeaders } from "../config/security-headers.ts";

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

/** Adds corpus files through the file input. */
export async function addCorpusFiles(
  page: Page,
  ...files: readonly string[]
): Promise<void> {
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles(files.map((file) => join(corpus, file)));
}

/**
 * Fixes the check time through its dialog, so screenshots and texts do not
 * depend on the day the test runs: 15 June 2027, 10:00 UTC.
 */
export async function fixCheckTime(page: Page): Promise<void> {
  await page.getByRole("button", { name: /^(Check at|Prüfen am) / }).click();
  const dialog = page.getByRole("dialog");
  const months = [
    ["January", "Januar"],
    ["February", "Februar"],
    ["March", "März"],
    ["April", "April"],
    ["May", "Mai"],
    ["June", "Juni"],
    ["July", "Juli"],
    ["August", "August"],
    ["September", "September"],
    ["October", "Oktober"],
    ["November", "November"],
    ["December", "Dezember"],
  ];
  const target = 2027 * 12 + 5;
  for (let step = 0; step < 120; step += 1) {
    // The dialog title is the first heading, the calendar's month the second.
    // The calendar heading reads "Date, December 2026" for screen readers.
    const heading =
      (await dialog
        .getByRole("heading", { name: /\p{L}+ \d{4}$/u })
        .textContent()) ?? "";
    const [name = "", year = ""] = heading.trim().split(" ").slice(-2);
    const month = months.findIndex((pair) => pair.includes(name));
    if (month < 0 || year === "") {
      throw new Error(`Unexpected calendar heading: ${heading}`);
    }
    const shown = Number(year) * 12 + month;
    if (shown === target) {
      break;
    }
    // React Aria adds a second, hidden button of each kind for screen readers.
    await dialog
      .locator(`button[slot="${shown < target ? "next" : "previous"}"]`)
      .click();
  }
  await dialog.getByRole("grid").getByText("15", { exact: true }).click();
  const segments = dialog.getByRole("spinbutton");
  await segments.nth(0).fill("10");
  await segments.nth(1).fill("00");
  await dialog
    .getByRole("button", {
      name: /^(Check at this time|Zu diesem Zeitpunkt prüfen)$/,
    })
    .click();
  await expect(dialog).toHaveCount(0);
}

const securityHeaderNames = new Set(
  Object.keys(securityHeaders()).map((name) => name.toLowerCase()),
);

/**
 * Serves every response of the app's origin without the security headers, as
 * static hosts such as GitHub Pages do (S-08-4). What remains is what the
 * files bring along: the meta CSP and the frame guard.
 */
export async function serveWithoutSecurityHeaders(
  page: Page,
  appUrl: string,
): Promise<void> {
  const { origin } = new URL(appUrl);
  await page.route(
    // blob: URLs carry the app's origin too, but never reach a server.
    (url) => url.protocol.startsWith("http") && url.origin === origin,
    async (route) => {
      const response = await route.fetch();
      const headers = Object.fromEntries(
        Object.entries(response.headers()).filter(
          ([name]) => !securityHeaderNames.has(name.toLowerCase()),
        ),
      );
      await route.fulfill({ response, headers });
    },
  );
}

/**
 * A page of another origin that shows the app in a frame filling the window.
 * It stays on the loopback address, so rules for requests from public sites
 * into the local network (Private Network Access) never apply.
 */
const embedderUrl = "http://127.0.0.1:4999/embedder.html";

export async function openInForeignFrame(
  page: Page,
  appUrl: string,
): Promise<void> {
  await page.route(embedderUrl, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><title>Embedder</title><body style="margin:0"><iframe src="${appUrl}" title="Embedded app" style="display:block;width:100vw;height:100vh;border:0"></iframe></body>`,
    }),
  );
  await page.goto(embedderUrl);
}

/**
 * Lets the page and the analysis worker each fetch the app's favicon. The URL
 * is absolute, because the worker's own address is a blob: URL.
 */
export async function tryRequests(
  page: Page,
  worker: Worker,
): Promise<{ readonly page: string; readonly worker: string }> {
  const url = new URL("./favicon.svg", page.url()).href;
  const attempt = (target: string) =>
    fetch(target).then(
      () => "sent",
      () => "blocked",
    );
  return {
    page: await page.evaluate(attempt, url),
    worker: await worker.evaluate(attempt, url),
  };
}
