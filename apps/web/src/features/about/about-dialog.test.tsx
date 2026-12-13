// SPDX-License-Identifier: Apache-2.0
import { beforeEach, describe, expect, test } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { resetPreferences } from "../../test-utils.ts";
import { AboutDialog, SOURCE_URL } from "./AboutDialog.tsx";

describe("about dialog", () => {
  beforeEach(() => {
    resetPreferences("en");
  });

  test("shows version, commit, license, source and third-party notices", async () => {
    const screen = await render(<AboutDialog />);
    await screen.getByRole("button", { name: "About" }).click();

    const dialog = screen.getByRole("dialog", { name: "About PKI Inspector" });
    await expect.element(dialog).toBeVisible();
    await expect.element(dialog.getByText("0.0.0-test")).toBeVisible();
    await expect.element(dialog.getByText("0123456789ab")).toBeVisible();
    await expect.element(dialog.getByText("Apache License 2.0")).toBeVisible();
    // Status of the algorithm guidance this release carries (S-09-6).
    await expect.element(dialog.getByText("13 Dec 2026")).toBeVisible();
    await expect
      .element(
        dialog.getByRole("link", { name: "github.com/c0ball/pki-inspector" }),
      )
      .toHaveAttribute("href", SOURCE_URL);
    await expect
      .element(dialog.getByRole("link", { name: "THIRD-PARTY-NOTICES.txt" }))
      .toHaveAttribute("href", "./THIRD-PARTY-NOTICES.txt");
  });

  test("says what the host sees and that results come without warranty", async () => {
    const screen = await render(<AboutDialog />);
    await screen.getByRole("button", { name: "About" }).click();

    const dialog = screen.getByRole("dialog", { name: "About PKI Inspector" });
    await expect
      .element(dialog.getByText(/sees your IP address.*never your inputs/))
      .toBeVisible();
    await expect.element(dialog.getByText(/without warranty/)).toBeVisible();
  });

  test("closes with Escape and returns focus to the trigger", async () => {
    const screen = await render(<AboutDialog />);
    const trigger = screen.getByRole("button", { name: "About" });
    await trigger.click();
    await expect.element(screen.getByRole("dialog")).toBeVisible();

    await userEvent.keyboard("{Escape}");
    await expect.element(screen.getByRole("dialog")).not.toBeInTheDocument();
    await expect.element(trigger).toHaveFocus();
  });
});
