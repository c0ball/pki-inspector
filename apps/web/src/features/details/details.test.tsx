// SPDX-License-Identifier: Apache-2.0
import { beforeEach, describe, expect, test } from "vitest";
import { render } from "vitest-browser-react";
import csrPem from "../../../../../corpus/algorithms/rsa-2048/leaf.csr?raw";
import bareKey from "../../../../../corpus/algorithms/ec-p256/key-sec1-without-public.pem?raw";
import chainPem from "../../../../../corpus/algorithms/ec-p256/chain.pem?raw";
import bidiPem from "../../../../../corpus/formats/names-control-bidi/leaf.pem?raw";
import brokenSan from "../../../../../corpus/broken/extension-unreadable/leaf.pem?raw";
import month13 from "../../../../../corpus/broken/structure-invalid/leaf.pem?raw";
import { useEngine } from "../../state/engine.ts";
import { useSelection } from "../../state/selection.ts";
import { resetPreferences, useInMemoryEngine } from "../../test-utils.ts";
import { FindingsPanel } from "../findings/FindingsPanel.tsx";
import { useInputNotices } from "../input/inputActions.ts";
import { InputPanel } from "../input/InputPanel.tsx";
import { DetailsPanel } from "./DetailsPanel.tsx";

function Workspace() {
  return (
    <>
      <InputPanel />
      <DetailsPanel />
      <FindingsPanel />
    </>
  );
}

beforeEach(() => {
  resetPreferences("en");
  useInputNotices.getState().clear();
  useSelection.getState().select(null);
  useInMemoryEngine();
});

async function paste(...texts: readonly string[]): Promise<void> {
  await useEngine.getState().addInputs(
    texts.map((text, index) => ({
      kind: "paste" as const,
      name: `input ${String(index + 1)}`,
      text,
    })),
  );
}

describe("details", () => {
  test("a certificate shows names, extensions with explanations and identifiers", async () => {
    const screen = await render(<Workspace />);
    await paste(chainPem);
    await screen
      .getByRole("option", { name: /ec-p256\.algorithms\.example\.test/ })
      .click();
    const details = screen.getByRole("article");
    await expect
      .element(
        details.getByRole("heading", {
          name: "ec-p256.algorithms.example.test",
        }),
      )
      .toBeVisible();
    await expect
      .element(details.getByText("DNS", { exact: true }))
      .toBeVisible();
    await expect
      .element(details.getByText(/Clients check host names here/))
      .toBeVisible();
    await expect
      .element(details.getByText("SHA-256 fingerprint"))
      .toBeVisible();
    await expect.element(details.getByText("Found in")).toBeVisible();
  });

  test("a CSR names what it requests and never shows the challenge password", async () => {
    const screen = await render(<Workspace />);
    await paste(csrPem);
    await screen.getByRole("option", { name: /rsa-2048\.algorithms/ }).click();
    const details = screen.getByRole("article");
    await expect
      .element(details.getByText("Requested Subject Alternative Names"))
      .toBeVisible();
    await expect.element(details.getByText("challengePassword")).toBeVisible();
    await expect
      .element(details.getByText("present, value not shown"))
      .toBeVisible();
    expect(document.body.textContent).not.toContain("not a real password");
  });

  test("a key without public half shows the derived key and the import", async () => {
    const screen = await render(<Workspace />);
    await paste(bareKey);
    await screen.getByRole("option", { name: /EC P-256, private key/ }).click();
    const details = screen.getByRole("article");
    await expect.element(details.getByText("Public key derived")).toBeVisible();
    await expect
      .element(details.getByText("Imported in the worker"))
      .toBeVisible();
    await expect
      .element(details.getByText("SEC1 (EC PRIVATE KEY)"))
      .toBeVisible();
    await expect
      .element(details.getByText(/Computed from the private key/))
      .toBeVisible();
  });

  test("control and bidi characters in a name are shown as marks, not applied", async () => {
    const screen = await render(<Workspace />);
    await paste(bidiPem);
    await expect.element(screen.getByText("Objects")).toBeVisible();
    const option = document.querySelector('[role="option"]');
    expect(option?.textContent).toMatch(/secureU\+200B-U\+202Efdp\.exe/);
    // The override itself never reaches the page as a character.
    expect(document.body.textContent).not.toContain("\u202E");
    (option as HTMLElement).click();
    await expect
      .element(screen.getByRole("article").getByText("U+202E").first())
      .toBeVisible();
  });

  test("an unreadable structure stays in the inventory with its reason", async () => {
    const screen = await render(<Workspace />);
    await paste(month13);
    await screen
      .getByRole("option", { name: /Unreadable certificate/ })
      .click();
    await expect
      .element(screen.getByText("This certificate cannot be read"))
      .toBeVisible();
  });

  test("opening a finding selects its object and marks the finding", async () => {
    const screen = await render(<Workspace />);
    await paste(brokenSan);
    await screen
      .getByRole("button", { name: /Extension cannot be read/ })
      .click();
    await expect
      .element(
        screen
          .getByRole("article")
          .getByRole("heading", { name: "broken-san.example.test" }),
      )
      .toBeVisible();
    await expect
      .element(
        screen.getByText(
          /The extension Subject Alternative Name cannot be read/,
        ),
      )
      .toBeVisible();
  });

  test("objects sort by validity or by name", async () => {
    const screen = await render(<Workspace />);
    await paste(chainPem, csrPem);
    const names = () =>
      Array.from(
        document.querySelectorAll('[role="option"]'),
        (option) =>
          option.textContent.split(
            /(?:Leaf|Intermediate|Root|CSR|Self-signed leaf|Certificate|Private key),/u,
          )[0] ?? "",
      );
    await expect.element(screen.getByRole("option").first()).toBeVisible();
    const byValidity = names();
    await screen.getByRole("radio", { name: "Name" }).click();
    const byName = names();
    expect(byName).toEqual(
      [...byValidity].sort((a, b) => a.localeCompare(b, "en")),
    );
    expect(byName).not.toEqual(byValidity);
  });
});
