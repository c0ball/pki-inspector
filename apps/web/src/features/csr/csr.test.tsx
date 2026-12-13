// SPDX-License-Identifier: Apache-2.0
import { beforeEach, describe, expect, test } from "vitest";
import { render } from "vitest-browser-react";
import mismatchChain from "../../../../../corpus/broken/csr-mismatch/chain.pem?raw";
import mismatchKey from "../../../../../corpus/broken/csr-mismatch/key.pem?raw";
import namesChain from "../../../../../corpus/formats/names-csr-config/chain.pem?raw";
import ecChain from "../../../../../corpus/algorithms/ec-p256/chain.pem?raw";
import brokenLeaf from "../../../../../corpus/broken/signature-invalid/leaf.pem?raw";
import brokenChain from "../../../../../corpus/broken/signature-invalid/chain.pem?raw";
import { useDetailsView } from "../../state/detailsView.ts";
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

describe("Extract CSR", () => {
  test("with the private key in the inventory the dialog shows a signed CSR", async () => {
    const screen = await render(<Workspace />);
    await paste(mismatchChain, mismatchKey);
    await screen.getByRole("button", { name: "Extract CSR" }).click();
    const dialog = screen.getByRole("dialog", {
      name: "CSR from this certificate",
    });
    await expect
      .element(dialog.getByText(/Signed with the private key from input 2/))
      .toBeVisible();
    const pem = dialog.getByLabelText("mismatch.example.test.csr");
    await expect.element(pem).toBeVisible();
    expect(
      pem
        .element()
        .textContent.startsWith("-----BEGIN CERTIFICATE REQUEST-----"),
    ).toBe(true);
    await expect
      .element(
        dialog.getByRole("button", {
          name: "Download mismatch.example.test.csr",
        }),
      )
      .toBeVisible();
    await expect
      .element(dialog.getByRole("button", { name: "Copy CSR" }))
      .toBeVisible();
    // What goes in is listed before anything is copied (V-07-4).
    await expect.element(dialog.getByText("Extended Key Usage")).toBeVisible();
    await expect.element(dialog.getByText(/Not taken over/)).toBeVisible();
  });

  test("without a key the dialog offers the OpenSSL configuration, the command and its notes", async () => {
    const screen = await render(<Workspace />);
    await paste(namesChain);
    await screen.getByRole("button", { name: "Extract CSR" }).click();
    const dialog = screen.getByRole("dialog", {
      name: "CSR from this certificate",
    });
    await expect
      .element(
        dialog.getByText(/No private key with this certificate's public key/),
      )
      .toBeVisible();
    const config = dialog.getByLabelText("names.example.test.cnf");
    await expect.element(config).toBeVisible();
    expect(config.element().textContent).toContain("[req]\nprompt = no");
    await expect
      .element(dialog.getByLabelText("command"))
      .toHaveTextContent(
        "openssl req -new -key names.example.test.key -config names.example.test.cnf -out names.example.test.csr",
      );
    await expect
      .element(dialog.getByText("Multi-valued RDNs become single RDNs."))
      .toBeVisible();
    await expect
      .element(
        dialog.getByRole("button", { name: "Download names.example.test.cnf" }),
      )
      .toBeVisible();
  });
});

describe("source links", () => {
  test("a finding links its RFC section in a new tab", async () => {
    const screen = await render(<Workspace />);
    await paste(brokenLeaf, brokenChain);
    await screen
      .getByRole("button", { name: /Signature does not match/ })
      .click();
    const link = screen.getByRole("link", {
      name: "RFC 5280, section 6.1.3 (opens in a new tab)",
    });
    await expect
      .element(link)
      .toHaveAttribute(
        "href",
        "https://www.rfc-editor.org/rfc/rfc5280.html#section-6.1.3",
      );
    await expect.element(link).toHaveAttribute("target", "_blank");
    await expect.element(link).toHaveAttribute("rel", "noopener noreferrer");
    await expect.element(screen.getByText("(a)(1)")).toBeVisible();
  });

  test("from a P-256 CA it names the key's finding and a command for a new key (S-09-10)", async () => {
    const screen = await render(<Workspace />);
    await paste(ecChain);
    const intermediate = useEngine
      .getState()
      .snapshot.objects.find(
        (object) =>
          object.kind === "certificate" &&
          "subject" in object &&
          object.subject.display.includes("Intermediate"),
      );
    useSelection.getState().select(intermediate?.id ?? null);
    await screen.getByRole("button", { name: "Extract CSR" }).click();
    const dialog = screen.getByRole("dialog", {
      name: "CSR from this certificate",
    });
    await expect
      .element(dialog.getByRole("heading", { name: "About the key" }))
      .toBeVisible();
    await expect
      .element(
        dialog.getByText(
          "CA key on P-256: Chrome and Microsoft withdraw trust",
        ),
      )
      .toBeVisible();
    await expect
      .element(dialog.getByText(/A CSR with the same key carries this over/u))
      .toBeVisible();
    const commands = dialog
      .getByText(/^openssl /u)
      .elements()
      .map((element) => element.textContent);
    const newKey = commands.find((command) => command.includes("genpkey"));
    const request = commands.find((command) => command.includes("req -new"));
    expect(newKey).toMatch(
      /^openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-384 -out (\S+\.key)$/u,
    );
    // The new key file is the one the request command takes (S-07-3).
    const file = /-out (\S+\.key)$/u.exec(newKey ?? "")?.[1] ?? "";
    expect(request).toContain(`-key ${file} `);
  });
});
