// SPDX-License-Identifier: Apache-2.0
import { beforeEach, describe, expect, test } from "vitest";
import { render } from "vitest-browser-react";
import { usePreferences } from "../state/preferences.ts";
import { resetPreferences } from "../test-utils.ts";
import { AppFooter, shortCommit } from "./AppFooter.tsx";

describe("app footer", () => {
  beforeEach(() => {
    resetPreferences("en");
  });

  test("shows the version and, in brackets, the short commit", async () => {
    const screen = await render(<AppFooter />);
    await expect
      .element(screen.getByRole("contentinfo"))
      .toHaveTextContent("Version 0.0.0-test (0123456)");
  });

  test("reads the same in German", async () => {
    usePreferences.setState({ locale: "de" });
    const screen = await render(<AppFooter />);
    await expect
      .element(screen.getByRole("contentinfo"))
      .toHaveTextContent("Version 0.0.0-test (0123456)");
  });

  test("shortens a commit to seven characters and drops an unknown one", () => {
    expect(shortCommit("0123456789ab")).toBe("0123456");
    expect(shortCommit("dff97c0b14a2c3d4e5f60718293a4b5c6d7e8f90")).toBe(
      "dff97c0",
    );
    expect(shortCommit("unknown")).toBeNull();
    expect(shortCommit("")).toBeNull();
  });
});
