// SPDX-License-Identifier: Apache-2.0
import { beforeEach, describe, expect, test } from "vitest";
import { render } from "vitest-browser-react";
import ecChain from "../../../../../corpus/algorithms/ec-p256/chain.pem?raw";
import ecCsr from "../../../../../corpus/algorithms/ec-p256/leaf.csr?raw";
import mixed from "../../../../../corpus/formats/mixed-blocks/mixed.pem?raw";
import rsaChain from "../../../../../corpus/algorithms/rsa-2048/chain.pem?raw";
import differsChain from "../../../../../corpus/broken/csr-key-differs/chain.pem?raw";
import differsCsr from "../../../../../corpus/broken/csr-key-differs/request.csr?raw";
import mismatchChain from "../../../../../corpus/broken/csr-mismatch/chain.pem?raw";
import mismatchCsr from "../../../../../corpus/broken/csr-mismatch/request.csr?raw";
import mismatchKey from "../../../../../corpus/broken/csr-mismatch/key.pem?raw";
import { useDetailsView } from "../../state/detailsView.ts";
import { useEngine } from "../../state/engine.ts";
import { useSelection } from "../../state/selection.ts";
import { resetPreferences, useInMemoryEngine } from "../../test-utils.ts";
import { ChainPanel } from "../chain/ChainPanel.tsx";
import { DetailsPanel } from "../details/DetailsPanel.tsx";
import { FindingsPanel } from "../findings/FindingsPanel.tsx";
import { useInputNotices } from "../input/inputActions.ts";
import { InputPanel } from "../input/InputPanel.tsx";

function Workspace() {
  return (
    <>
      <InputPanel />
      <ChainPanel />
      <DetailsPanel />
      <FindingsPanel />
    </>
  );
}

beforeEach(() => {
  resetPreferences("en");
  useInputNotices.getState().clear();
  useSelection.getState().select(null);
  useDetailsView.setState({ tab: "details", kind: null });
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

const csrOption = /CSR, /;

describe("comparison", () => {
  test("a CSR with a partner opens the comparison table of mockup 07", async () => {
    const screen = await render(<Workspace />);
    await paste(mismatchChain, mismatchCsr, mismatchKey);
    await screen.getByRole("option", { name: csrOption }).click();
    await expect
      .element(screen.getByRole("tab", { name: "Comparison" }))
      .toHaveAttribute("aria-selected", "true");
    const table = screen.getByRole("table", {
      name: "CSR compared with certificate",
    });
    await expect.element(table).toBeVisible();
    await expect.element(table.getByText("Same key")).toBeVisible();
    await expect
      .element(table.getByText("OU=Platform removed by the CA"))
      .toBeVisible();
    await expect
      .element(table.getByText("mismatch.example.net missing"))
      .toBeVisible();
    await expect
      .element(table.getByText(/TLS Web Client Authentication.* added$/))
      .toBeVisible();
    await expect
      .element(screen.getByText("Private key: matches the key in input 3"))
      .toBeVisible();
  });

  test("a certificate opens Details, keeps the tab within its kind, and a key lists its partners", async () => {
    const screen = await render(<Workspace />);
    await paste(mismatchChain, mismatchCsr, mismatchKey);
    await expect
      .element(screen.getByRole("tab", { name: "Details" }))
      .toHaveAttribute("aria-selected", "true");
    await screen.getByRole("option", { name: /private key/ }).click();
    await expect
      .element(screen.getByText(/^Matches mismatch\.example\.test in input 1/))
      .toBeVisible();
    await screen.getByRole("tab", { name: "Comparison" }).click();
    await expect
      .element(screen.getByText("Objects with this key"))
      .toBeVisible();
    const links = screen
      .getByRole("tabpanel")
      .getByRole("button", { name: /mismatch\.example\.test/ });
    expect(links.elements()).toHaveLength(2);
  });

  test("a CSR without partner offers Compare with, and the choice can be removed", async () => {
    const screen = await render(<Workspace />);
    await paste(differsChain, differsCsr, rsaChain);
    await screen.getByRole("option", { name: csrOption }).click();
    await screen.getByRole("tab", { name: "Comparison" }).click();
    await expect.element(screen.getByText("Compare with …")).toBeVisible();
    await screen
      .getByRole("button", { name: /^key-differs\.example\.test/ })
      .click();
    await expect.element(screen.getByText("Key differs")).toBeVisible();
    await expect.element(screen.getByText("Compared by hand.")).toBeVisible();
    await expect
      .element(
        screen.getByRole("button", {
          name: /CSR and certificate have different keys/,
        }),
      )
      .toBeVisible();
    // The chain shows the compared certificate with the red box (S-06-9).
    await expect
      .element(
        screen
          .getByRole("region", { name: "Chain" })
          .getByText("compared, key differs"),
      )
      .toBeVisible();
    await screen.getByRole("button", { name: "Remove comparison" }).click();
    await expect.element(screen.getByText("Compare with …")).toBeVisible();
  });

  test("a CSR with the key of two certificates switches between them", async () => {
    const screen = await render(<Workspace />);
    await paste(ecChain, ecCsr, mixed);
    await screen
      .getByRole("option", { name: /^ec-p256\.algorithms\.example\.test CSR/ })
      .click();
    const switcher = screen.getByRole("radiogroup", { name: "Compared with" });
    await expect.element(switcher).toBeVisible();
    await switcher.getByRole("radio", { name: "formats.example.test" }).click();
    await expect
      .element(
        screen
          .getByRole("table")
          .getByText("formats.example.test", { exact: true })
          .first(),
      )
      .toBeVisible();
  });
});
