// SPDX-License-Identifier: Apache-2.0
import { userEvent } from "vitest/browser";
import { beforeEach, describe, expect, test } from "vitest";
import { render } from "vitest-browser-react";
import chainPem from "../../../../../corpus/algorithms/ec-p256/chain.pem?raw";
import rsaKey from "../../../../../corpus/algorithms/rsa-2048/key-pkcs8.pem?raw";
import fourPaths from "../../../../../corpus/algorithms/four-paths/bundle.pem?raw";
import month13 from "../../../../../corpus/broken/structure-invalid/leaf.pem?raw";
import vaultResponse from "../../../../../corpus/broken/vault-rotation/response.json?raw";
import { useEngine } from "../../state/engine.ts";
import { useSelection } from "../../state/selection.ts";
import { resetPreferences, useInMemoryEngine } from "../../test-utils.ts";
import { DetailsPanel } from "../details/DetailsPanel.tsx";
import { useInputNotices } from "../input/inputActions.ts";
import { InputPanel } from "../input/InputPanel.tsx";
import { ChainPanel } from "./ChainPanel.tsx";

function Workspace() {
  return (
    <>
      <InputPanel />
      <ChainPanel />
      <DetailsPanel />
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

const chain = () =>
  document.querySelector<HTMLElement>('[data-area="graph"]') ?? document.body;
const details = () =>
  document.querySelector<HTMLElement>('[data-area="details"]') ?? document.body;

describe("chain", () => {
  test("the first leaf is selected automatically and its chain is complete", async () => {
    const screen = await render(<Workspace />);
    await paste(chainPem);
    const area = screen.getByRole("region", { name: "Chain" });
    await expect.element(area.getByText("1 path, complete")).toBeVisible();
    await expect
      .element(
        screen
          .getByRole("article")
          .getByRole("heading", { name: "ec-p256.algorithms.example.test" }),
      )
      .toBeVisible();
    const nodes = area.getByRole("button", {
      name: /Algorithms EC-P256|ec-p256/,
    });
    expect(nodes.elements()).toHaveLength(3);
    await expect
      .element(area.getByText("Signature valid").first())
      .toBeVisible();
  });

  test("selecting a node in the chain keeps the chain and changes the details", async () => {
    const screen = await render(<Workspace />);
    await paste(chainPem);
    const area = screen.getByRole("region", { name: "Chain" });
    await area
      .getByRole("button", { name: /Algorithms EC-P256 Intermediate/ })
      .click();
    await expect
      .element(
        screen
          .getByRole("article")
          .getByRole("heading", { name: "Algorithms EC-P256 Intermediate" }),
      )
      .toBeVisible();
    // The leaf stays in the chain; the anchor did not move (S-05-7).
    await expect
      .element(area.getByRole("button", { name: /^ec-p256\.algorithms/ }))
      .toBeVisible();
    await expect
      .element(
        area.getByRole("button", { name: /Algorithms EC-P256 Intermediate/ }),
      )
      .toHaveAttribute("aria-current", "true");
  });

  test("arrow keys move along the spine", async () => {
    const screen = await render(<Workspace />);
    await paste(chainPem);
    const area = screen.getByRole("region", { name: "Chain" });
    const root = area.getByRole("button", { name: /Algorithms EC-P256 Root/ });
    await expect.element(root).toBeVisible();
    (root.element() as HTMLElement).focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement?.textContent).toMatch(
      /Algorithms EC-P256 Intermediate/,
    );
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement?.textContent).toMatch(/^ec-p256\.algorithms/);
    await userEvent.keyboard("{ArrowUp}{ArrowUp}");
    expect(document.activeElement?.textContent).toMatch(
      /Algorithms EC-P256 Root/,
    );
  });

  test("further paths are branches, two visible and the rest behind a button", async () => {
    const screen = await render(<Workspace />);
    await paste(fourPaths);
    const area = screen.getByRole("region", { name: "Chain" });
    await expect
      .element(area.getByText("4 paths, preferred path marked"))
      .toBeVisible();
    await expect.element(area.getByText("Preferred path")).toBeVisible();
    await expect
      .element(area.getByText("Path 2", { exact: true }))
      .toBeVisible();
    await expect
      .element(area.getByText("Path 3", { exact: true }))
      .toBeVisible();
    expect(chain().textContent).not.toContain("Path 4");
    await area.getByRole("button", { name: "Show 1 more path" }).click();
    await expect
      .element(area.getByText("Path 4", { exact: true }))
      .toBeVisible();
    await area.getByRole("button", { name: "Show fewer paths" }).click();
    expect(chain().textContent).not.toContain("Path 4");
  });

  test("a missing issuer and the issuing_ca that did not sign stand in the chain", async () => {
    const screen = await render(<Workspace />);
    await paste(vaultResponse);
    const area = screen.getByRole("region", { name: "Chain" });
    await expect
      .element(area.getByText("1 path, issuer missing"))
      .toBeVisible();
    await expect.element(area.getByText("Rotation Issuing CA 2")).toBeVisible();
    await expect
      .element(area.getByText("Missing", { exact: true }))
      .toBeVisible();
    await expect
      .element(area.getByText(/Named as issuing_ca, but did not sign/))
      .toBeVisible();
    // Selecting the box keeps the chain (it is shown) and opens the CA.
    await area.getByRole("button", { name: "Rotation Issuing CA 1" }).click();
    await expect
      .element(
        screen
          .getByRole("article")
          .getByRole("heading", { name: "Rotation Issuing CA 1" }),
      )
      .toBeVisible();
    await expect
      .element(area.getByText("1 path, issuer missing"))
      .toBeVisible();
  });

  test("a CA outside the shown chain gets its own view with the certificates it issues", async () => {
    const screen = await render(<Workspace />);
    await paste(vaultResponse);
    await screen.getByRole("option", { name: /^Rotation Root/ }).click();
    const area = screen.getByRole("region", { name: "Chain" });
    await expect.element(area.getByText("Issues 1 certificate:")).toBeVisible();
    await area.getByRole("button", { name: "Rotation Issuing CA 1" }).click();
    await expect
      .element(
        screen
          .getByRole("article")
          .getByRole("heading", { name: "Rotation Issuing CA 1" }),
      )
      .toBeVisible();
    expect(details().textContent).toContain("Rotation Issuing CA 1");
  });

  test("a key without certificate and an unreadable object show an empty state", async () => {
    const screen = await render(<Workspace />);
    await paste(rsaKey, month13);
    await screen.getByRole("option", { name: /private key/ }).click();
    const area = screen.getByRole("region", { name: "Chain" });
    await expect
      .element(area.getByText("No certificate with this key in the inventory."))
      .toBeVisible();
    await screen
      .getByRole("option", { name: /Unreadable certificate/ })
      .click();
    await expect
      .element(
        area.getByText("This object cannot be read; the details say why."),
      )
      .toBeVisible();
  });
});
