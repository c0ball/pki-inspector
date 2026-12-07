// SPDX-License-Identifier: Apache-2.0
import { beforeEach, describe, expect, test } from "vitest";
import { render } from "vitest-browser-react";
import chainPem from "../../../../../corpus/algorithms/ec-p256/chain.pem?raw";
import keyIdChain from "../../../../../corpus/broken/key-id-mismatch/chain.pem?raw";
import brokenLeaf from "../../../../../corpus/broken/signature-invalid/leaf.pem?raw";
import brokenChain from "../../../../../corpus/broken/signature-invalid/chain.pem?raw";
import vaultResponse from "../../../../../corpus/broken/vault-rotation/response.json?raw";
import { useEngine } from "../../state/engine.ts";
import { useSelection } from "../../state/selection.ts";
import { resetPreferences, useInMemoryEngine } from "../../test-utils.ts";
import { DetailsPanel } from "../details/DetailsPanel.tsx";
import { FindingsPanel } from "../findings/FindingsPanel.tsx";
import { useInputNotices } from "../input/inputActions.ts";
import { InputPanel } from "../input/InputPanel.tsx";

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

describe("analysis in the interface", () => {
  test("objects carry their role from the chain graph", async () => {
    const screen = await render(<Workspace />);
    await paste(chainPem);
    await expect
      .element(
        screen.getByRole("option", { name: /ec-p256\.algorithms.*Leaf/ }),
      )
      .toBeVisible();
    await expect
      .element(screen.getByRole("option", { name: /Intermediate/ }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("option", { name: /Root/ }))
      .toBeVisible();
    await screen.getByRole("option", { name: /Intermediate/ }).click();
    const details = screen.getByRole("article");
    await expect
      .element(details.getByText("Intermediate", { exact: true }))
      .toBeVisible();
  });

  test("a verified chain shows a valid signature and the issuer with its checks", async () => {
    const screen = await render(<Workspace />);
    await paste(chainPem);
    await screen
      .getByRole("option", { name: /ec-p256\.algorithms.*Leaf/ })
      .click();
    const details = screen.getByRole("article");
    await expect
      .element(details.getByText("Signature valid").first())
      .toBeVisible();
    await expect.element(details.getByText("Issuers")).toBeVisible();
    await expect.element(details.getByText("Name matches")).toBeVisible();
    await expect.element(details.getByText("Key ID matches")).toBeVisible();
    const issuerLink = details.getByRole("button", { name: /Intermediate/ });
    await issuerLink.click();
    await expect
      .element(
        screen
          .getByRole("option", { name: /Intermediate/ })
          .and(screen.getByRole("option", { selected: true })),
      )
      .toBeVisible();
  });

  test("a broken signature shows the badge and the failed check", async () => {
    const screen = await render(<Workspace />);
    await paste(brokenLeaf, brokenChain);
    await screen.getByRole("option", { name: /signature\.example/ }).click();
    const details = screen.getByRole("article");
    // The badge and the check of the only issuer candidate.
    await expect
      .element(details.getByText("Signature invalid").nth(1))
      .toBeVisible();
    await expect.element(details.getByText("Name matches")).toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: /Signature does not match/ }))
      .toBeVisible();
  });

  test("a finding on an edge names both ends and selects the child", async () => {
    const screen = await render(<Workspace />);
    await paste(keyIdChain);
    const finding = screen.getByRole("button", {
      name: /Key identifiers do not match/,
    });
    await expect.element(finding).toBeVisible();
    expect(finding.element().textContent).toContain(
      "key-id.example.test \u2192 Key ID Mismatch Intermediate",
    );
    await finding.click();
    await expect
      .element(
        screen
          .getByRole("article")
          .getByRole("heading", { name: "key-id.example.test" }),
      )
      .toBeVisible();
    await expect
      .element(screen.getByText(/Authority Key ID of the certificate/))
      .toBeVisible();
  });

  test("the severity filter narrows the findings and counts each severity", async () => {
    const screen = await render(<Workspace />);
    await paste(vaultResponse);
    const filter = screen.getByRole("radiogroup", { name: "Show findings" });
    await expect
      .element(
        screen.getByRole("button", {
          name: /issuing_ca did not issue the certificate/,
        }),
      )
      .toBeVisible();
    const rows = () =>
      screen.getByRole("button", { name: /^(Error|Warning|Note)/ }).elements()
        .length;
    const all = rows();
    expect(all).toBeGreaterThan(1);
    await filter.getByRole("radio", { name: /Errors/ }).click();
    await expect
      .element(
        screen.getByRole("button", {
          name: /issuing_ca did not issue the certificate/,
        }),
      )
      .toBeVisible();
    const errors = filter.getByRole("radio", { name: /Errors/ });
    const errorCount = Number(errors.element().textContent.replace(/\D/gu, ""));
    expect(errorCount).toBeLessThan(all);
    await expect.poll(rows).toBe(errorCount);
    await filter.getByRole("radio", { name: /All/ }).click();
    await expect.poll(rows).toBe(all);
  });
});
