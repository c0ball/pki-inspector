// SPDX-License-Identifier: Apache-2.0
import { useState } from "react";
import { Button } from "react-aria-components";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { resetPreferences } from "../test-utils.ts";
import { Loading } from "./Loading.tsx";
import { ObjectList, type ObjectListItem } from "./ObjectList.tsx";
import { SegmentedControl } from "./SegmentedControl.tsx";
import { Tooltip } from "./Tooltip.tsx";
import { CopyButton } from "./values/CopyButton.tsx";
import { UnsafeText } from "./values/UnsafeText.tsx";

beforeEach(() => {
  resetPreferences("en");
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("copy button", () => {
  test("copies the value and confirms it for screen readers", async () => {
    const writeText = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue(undefined);
    const screen = await render(
      <CopyButton value="AE E2 FD" what="SHA-256 fingerprint" />,
    );
    await screen
      .getByRole("button", { name: "Copy SHA-256 fingerprint" })
      .click();
    expect(writeText).toHaveBeenCalledWith("AE E2 FD");
    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("Copied");
  });

  test("says so when the clipboard refuses", async () => {
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(
      new Error("denied"),
    );
    const screen = await render(<CopyButton value="x" what="serial number" />);
    await screen.getByRole("button", { name: "Copy serial number" }).click();
    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("Could not copy");
  });
});

describe("tooltip", () => {
  test("appears on keyboard focus", async () => {
    const screen = await render(
      <Tooltip content="About PKI Inspector">
        <Button aria-label="About">i</Button>
      </Tooltip>,
    );
    await userEvent.keyboard("{Tab}");
    await expect
      .element(screen.getByRole("button", { name: "About" }))
      .toHaveFocus();
    await expect
      .element(screen.getByRole("tooltip"))
      .toHaveTextContent("About PKI Inspector");
  });
});

describe("segmented control", () => {
  function Filter() {
    const [selected, setSelected] = useState<"all" | "error">("all");
    return (
      <>
        <SegmentedControl
          aria-label="Findings"
          items={[
            { id: "all", label: "All", count: 5 },
            { id: "error", label: "Errors", count: 1 },
          ]}
          selected={selected}
          onChange={setSelected}
        />
        <output>{selected}</output>
      </>
    );
  }

  test("selects exactly one segment and reports it", async () => {
    const screen = await render(<Filter />);
    const errors = screen.getByRole("radio", { name: "Errors 1" });
    await errors.click();
    await expect.element(errors).toBeChecked();
    await expect
      .element(screen.getByRole("radio", { name: "All 5" }))
      .not.toBeChecked();
    await expect.element(screen.getByRole("status")).toHaveTextContent("error");
  });
});

describe("untrusted text", () => {
  test("shows direction overrides as marks and never applies them", async () => {
    const screen = await render(<UnsafeText value={"invoice‮txt.exe"} />);
    const mark = screen.getByTitle(
      "Invisible character U+202E, RIGHT-TO-LEFT OVERRIDE",
    );
    await expect.element(mark).toHaveTextContent("U+202E");
    expect(screen.container.textContent).toBe("invoiceU+202Etxt.exe");
    expect(screen.container.textContent).not.toContain("‮");
  });
});

describe("loading", () => {
  test("stays hidden for short work and appears after the delay", async () => {
    const screen = await render(
      <Loading label="Analysing input…" delayMs={150} />,
    );
    expect(screen.container.textContent).toBe("");
    await expect
      .element(screen.getByRole("progressbar", { name: "Analysing input…" }))
      .toBeVisible();
  });
});

describe("object list", () => {
  const items: readonly ObjectListItem[] = [
    {
      id: "leaf",
      role: "leaf",
      name: "api.example.com",
      meta: "Leaf",
      state: "ok",
    },
    {
      id: "ca",
      role: "intermediate",
      name: "Example Corp Issuing CA 2",
      meta: "Intermediate",
      state: "ok",
    },
  ];

  function Inventory() {
    const [selected, setSelected] = useState<string | null>("leaf");
    return (
      <ObjectList
        aria-label="Objects"
        items={items}
        selected={selected}
        onSelect={setSelected}
      />
    );
  }

  test("moves the selection with the arrow keys", async () => {
    const screen = await render(<Inventory />);
    const leaf = screen.getByRole("option", { name: /^api\.example\.com/ });
    await expect.element(leaf).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{Tab}");
    await userEvent.keyboard("{ArrowDown}");
    await expect
      .element(
        screen.getByRole("option", { name: /^Example Corp Issuing CA 2/ }),
      )
      .toHaveAttribute("aria-selected", "true");
  });
});
