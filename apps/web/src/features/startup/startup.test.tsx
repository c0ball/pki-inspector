// SPDX-License-Identifier: Apache-2.0
import { beforeEach, describe, expect, test } from "vitest";
import { render } from "vitest-browser-react";
import { resetPreferences } from "../../test-utils.ts";
import { FramedPage } from "./FramedPage.tsx";
import { InsecureContextPage } from "./InsecureContextPage.tsx";
import { canStart, isFramed } from "./startup.ts";

describe("secure context", () => {
  beforeEach(() => {
    resetPreferences("en");
  });

  test("the app starts only with a secure context and WebCrypto", () => {
    expect(canStart({ isSecureContext: true, crypto: { subtle: {} } })).toBe(
      true,
    );
    expect(canStart({ isSecureContext: false, crypto: { subtle: {} } })).toBe(
      false,
    );
    expect(canStart({ isSecureContext: true, crypto: {} })).toBe(false);
    expect(canStart({ isSecureContext: true })).toBe(false);
    expect(canStart(window)).toBe(true);
  });

  test("the explanation page tells how to fix it, in both languages", async () => {
    const screen = await render(<InsecureContextPage />);
    await expect
      .element(
        screen.getByRole("heading", { name: "Secure connection required" }),
      )
      .toBeVisible();
    await screen.getByRole("radio", { name: "Deutsch" }).click();
    await expect
      .element(
        screen.getByRole("heading", {
          name: "Sichere Verbindung erforderlich",
        }),
      )
      .toBeVisible();
  });
});

describe("frames", () => {
  beforeEach(() => {
    resetPreferences("en");
  });

  test("a page is framed when its top window is another window", () => {
    const self = {};
    expect(isFramed({ self, top: self })).toBe(false);
    expect(isFramed({ self, top: {} })).toBe(true);
    // Vitest's browser mode runs the tests in an iframe.
    expect(isFramed(window)).toBe(window.top !== window.self);
  });

  test("the framed page offers to open the app directly in a new tab, in both languages", async () => {
    const href = "https://example.org/pki-inspector/";
    const screen = await render(<FramedPage href={href} />);
    await expect
      .element(
        screen.getByRole("heading", {
          name: "PKI Inspector can’t run inside another page",
        }),
      )
      .toBeVisible();
    const link = screen.getByRole("link", {
      name: "Open PKI Inspector directly",
    });
    await expect.element(link).toHaveAttribute("href", href);
    await expect.element(link).toHaveAttribute("target", "_blank");
    await expect.element(link).toHaveAttribute("rel", "noopener noreferrer");

    await screen.getByRole("radio", { name: "Deutsch" }).click();
    await expect
      .element(
        screen.getByRole("heading", {
          name: "PKI Inspector läuft nicht innerhalb einer anderen Seite",
        }),
      )
      .toBeVisible();
    await expect
      .element(
        screen.getByRole("link", { name: "PKI Inspector direkt öffnen" }),
      )
      .toBeVisible();
  });
});
