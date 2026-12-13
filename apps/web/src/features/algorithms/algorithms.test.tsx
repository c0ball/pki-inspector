// SPDX-License-Identifier: Apache-2.0
import { beforeEach, describe, expect, test } from "vitest";
import { render } from "vitest-browser-react";
import ecChain from "../../../../../corpus/algorithms/ec-p256/chain.pem?raw";
import { useDetailsView } from "../../state/detailsView.ts";
import { useEngine } from "../../state/engine.ts";
import { usePreferences } from "../../state/preferences.ts";
import { useSelection } from "../../state/selection.ts";
import { resetPreferences, useInMemoryEngine } from "../../test-utils.ts";
import { DetailsPanel } from "../details/DetailsPanel.tsx";
import { FindingsPanel } from "../findings/FindingsPanel.tsx";
import { usePrecautionarySync } from "./usePrecautionarySync.ts";

function Workspace() {
  usePrecautionarySync();
  return (
    <>
      <DetailsPanel />
      <FindingsPanel />
    </>
  );
}

const P256_TITLE = "CA key on P-256: Chrome and Microsoft withdraw trust";

beforeEach(() => {
  resetPreferences("en");
  useSelection.getState().select(null);
  useDetailsView.setState({ tab: "details", kind: null });
  useInMemoryEngine();
});

async function loadChain(): Promise<void> {
  // After both dates, so the text says the change is in effect.
  await useEngine.getState().setValidationTime("2027-06-01T00:00:00Z");
  await useEngine
    .getState()
    .addInputs([{ kind: "paste", name: "chain", text: ecChain }]);
}

describe("algorithm findings", () => {
  test("a P-256 intermediate shows the distrust warning with its sources (S-09-2, S-09-5)", async () => {
    const screen = await render(<Workspace />);
    await loadChain();
    const row = screen.getByRole("button", {
      name: new RegExp(`${P256_TITLE}.*EC-P256 Intermediate`, "u"),
    });
    await row.click();
    await expect
      .element(
        screen.getByText(
          "Algorithms EC-P256 Intermediate (intermediate CA) has an ECDSA key on P-256.",
        ),
      )
      .toBeVisible();
    await expect
      .element(
        screen.getByText(/15 March 2027 \(in effect at the check time\)/),
      )
      .toBeVisible();
    const chrome = screen.getByRole("link", {
      name: "Chrome (opens in a new tab)",
    });
    await expect
      .element(chrome)
      .toHaveAttribute(
        "href",
        "https://blog.google/security/keeping-https-connections-safe-in-chrome/",
      );
    await expect.element(chrome).toHaveAttribute("target", "_blank");
    await expect
      .element(
        screen.getByRole("link", {
          name: "Microsoft Trusted Root Program (opens in a new tab)",
        }),
      )
      .toBeVisible();
  });

  test("the mark in the details opens the finding (S-09-8)", async () => {
    const screen = await render(<Workspace />);
    await loadChain();
    const intermediate = useEngine
      .getState()
      .snapshot.objects.find(
        (object) =>
          object.kind === "certificate" &&
          "subject" in object &&
          object.subject.display.includes("Intermediate"),
      );
    useSelection.getState().select(intermediate?.id ?? null);
    await screen
      .getByRole("button", { name: "Chrome distrust from 15 Mar 2027" })
      .click();
    await expect
      .element(
        screen.getByRole("button", {
          name: new RegExp(`${P256_TITLE}.*EC-P256 Intermediate`, "u"),
          expanded: true,
        }),
      )
      .toBeVisible();
  });

  test("the precautionary switch adds findings and is stored (S-09-3, S-09-7)", async () => {
    const screen = await render(<Workspace />);
    await loadChain();
    const suspected = screen.getByRole("button", {
      name: /Key on a curve under suspicion/u,
    });
    await expect.element(suspected.first()).not.toBeInTheDocument();

    await screen.getByText("Precautionary checks", { exact: true }).click();
    // Root, intermediate and leaf each have their own P-256 key.
    await expect.poll(() => suspected.elements().length).toBe(3);
    // Root (2041) and intermediate (2036) outlive the end of 2035.
    await expect
      .poll(
        () =>
          screen
            .getByRole("button", {
              name: /Valid beyond the NIST deadline for classical keys/u,
            })
            .elements().length,
      )
      .toBe(2);
    await expect
      .element(screen.getByRole("switch", { name: "Precautionary checks" }))
      .toBeChecked();
    expect(usePreferences.getState().precautionary).toBe(true);
    expect(useEngine.getState().snapshot.precautionary).toBe(true);

    await screen.getByText("Precautionary checks", { exact: true }).click();
    await expect.poll(() => suspected.elements().length).toBe(0);
  });

  test("the popover explains the checks with the date and the sources (S-09-11)", async () => {
    const screen = await render(<Workspace />);
    await screen
      .getByRole("button", { name: "Explain precautionary checks" })
      .click();
    const dialog = screen.getByRole("dialog", { name: "Precautionary checks" });
    await expect
      .element(dialog.getByText(/Guidance as of 13 Dec 2026/u))
      .toBeVisible();
    await expect
      .element(dialog.getByText(/NSA, Immediate Actions to Push Toward/u))
      .toBeVisible();
    await expect
      .element(
        dialog.getByRole("link", { name: "NIST IR 8547 (opens in a new tab)" }),
      )
      .toHaveAttribute("href", "https://csrc.nist.gov/pubs/ir/8547/final");
    await expect
      .element(
        dialog.getByRole("link", { name: "Mozilla (opens in a new tab)" }),
      )
      .toBeVisible();
  });
});
