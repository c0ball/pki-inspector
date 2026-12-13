// SPDX-License-Identifier: Apache-2.0
import { beforeEach, describe, expect, test } from "vitest";
import { render } from "vitest-browser-react";
import chain from "../../../../../corpus/algorithms/ml-dsa-65/chain.pem?raw";
import key from "../../../../../corpus/algorithms/ml-dsa-65/key-both.pem?raw";
import inconsistent from "../../../../../corpus/broken/ml-dsa-key-inconsistent/key.pem?raw";
import { useDetailsView } from "../../state/detailsView.ts";
import { useEngine } from "../../state/engine.ts";
import { useSelection } from "../../state/selection.ts";
import { resetPreferences, useInMemoryEngine } from "../../test-utils.ts";
import { FindingsPanel } from "../findings/FindingsPanel.tsx";
import { DetailsPanel } from "./DetailsPanel.tsx";

function Workspace() {
  return (
    <>
      <DetailsPanel />
      <FindingsPanel />
    </>
  );
}

beforeEach(() => {
  resetPreferences("en");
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

function select(kind: "certificate" | "private-key", leaf = true): void {
  const object = useEngine
    .getState()
    .snapshot.objects.find(
      (entry) =>
        entry.kind === kind &&
        (kind === "private-key" ||
          ("summary" in entry &&
            "isCA" in entry.summary &&
            entry.summary.isCA === !leaf)),
    );
  useSelection.getState().select(object?.id ?? null);
}

describe("ML-DSA in the details (S-10-6)", () => {
  test("a leaf shows the parameter set, the security category and the sizes", async () => {
    const screen = await render(<Workspace />);
    await paste(chain);
    select("certificate");
    await expect.element(screen.getByText("ML-DSA-65").first()).toBeVisible();
    await expect.element(screen.getByText("3 of 5 (FIPS 204)")).toBeVisible();
    await expect
      .element(
        screen.getByText("public key 1,952 bytes, signature 3,309 bytes"),
      )
      .toBeVisible();
    // Verified in the core, so no finding says it cannot be checked.
    expect(
      useEngine
        .getState()
        .snapshot.findings.map((finding) => finding.code)
        .filter((code) => code.startsWith("SIG.")),
    ).toEqual([]);
  });

  test("a key shows its parameter set and matches the leaf", async () => {
    const screen = await render(<Workspace />);
    await paste(chain, key);
    select("private-key");
    await expect.element(screen.getByText("ML-DSA-65").first()).toBeVisible();
    await expect.element(screen.getByText("3 of 5 (FIPS 204)")).toBeVisible();
    expect(
      useEngine
        .getState()
        .snapshot.findings.map((finding) => finding.code)
        .filter((code) => code.startsWith("MATCH.")),
    ).toEqual([]);
  });

  test("a key whose seed and expanded key disagree is reported, in both languages", async () => {
    const screen = await render(<Workspace />);
    await paste(inconsistent);
    await screen
      .getByRole("button", { name: /Content cannot be read/u })
      .click();
    await expect
      .element(
        screen.getByText(/seed and expanded key do not belong together/u),
      )
      .toBeVisible();
    resetPreferences("de");
    await expect
      .element(
        screen.getByText(/Seed und erweiterter Key gehören nicht zusammen/u),
      )
      .toBeVisible();
  });
});
