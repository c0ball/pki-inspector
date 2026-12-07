// SPDX-License-Identifier: Apache-2.0
import { beforeEach, describe, expect, test } from "vitest";
import { render } from "vitest-browser-react";
import { resetPreferences } from "../../test-utils.ts";
import { InsecureContextPage } from "./InsecureContextPage.tsx";
import { canStart } from "./secureContext.ts";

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
