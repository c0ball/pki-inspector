// SPDX-License-Identifier: Apache-2.0
import { beforeEach, describe, expect, test } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import chainPem from "../../../../../corpus/formats/pem-lf/chain.pem?raw";
import vaultResponse from "../../../../../corpus/vault/v1-issue-json-ec/response.json?raw";
import { usePreferences } from "../../state/preferences.ts";
import { resetPreferences, useInMemoryEngine } from "../../test-utils.ts";
import { FindingsPanel } from "../findings/FindingsPanel.tsx";
import { useInputActions, useInputNotices } from "./inputActions.ts";
import { InputPanel } from "./InputPanel.tsx";

function Workspace() {
  return (
    <>
      <InputPanel />
      <FindingsPanel />
    </>
  );
}

let engine: ReturnType<typeof useInMemoryEngine>;

beforeEach(() => {
  resetPreferences("en");
  useInputNotices.getState().clear();
  engine = useInMemoryEngine();
});

/** The hidden file input behind "Choose files" and "Add files". */
function fileInput(container: HTMLElement): HTMLInputElement {
  const input = container.querySelector<HTMLInputElement>('input[type="file"]');
  if (input === null) {
    throw new Error("file input not found");
  }
  return input;
}

describe("input", () => {
  test("starts with drop area, file choice, paste field and privacy note", async () => {
    const screen = await render(<Workspace />);
    await expect.element(screen.getByText("Drop files here")).toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Choose files" }))
      .toBeVisible();
    await expect.element(screen.getByLabelText("Or paste text")).toBeVisible();
    await expect
      .element(screen.getByText(/Nothing is uploaded, nothing is stored/))
      .toBeVisible();
  });

  test("pasted text is analysed with Ctrl+Enter and named in order", async () => {
    const screen = await render(<Workspace />);
    const field = screen.getByLabelText("Or paste text");
    await field.fill(chainPem);
    await userEvent.keyboard("{Control>}{Enter}{/Control}");
    const card = screen.getByRole("region", { name: "Pasted text" });
    await expect.element(card).toBeVisible();
    await expect.element(card.getByText("3 certificates")).toBeVisible();
    await expect.element(field).not.toBeInTheDocument();

    const more = screen.getByLabelText("Paste text");
    await expect.element(more).toHaveValue("");
    await more.fill(chainPem);
    await screen.getByRole("button", { name: "Analyse" }).click();
    await expect
      .element(screen.getByRole("region", { name: "Pasted text 2" }))
      .toBeVisible();
  });

  test("a Vault response shows its summary and the key notice", async () => {
    const screen = await render(<Workspace />);
    const file = new File([vaultResponse], "response.json", {
      type: "application/json",
    });
    await userEvent.upload(fileInput(screen.container), file);
    const card = screen.getByRole("region", { name: "response.json" });
    await expect.element(card.getByText("Vault JSON, 5 parts")).toBeVisible();
    await expect
      .element(
        card.getByText("1 certificate, 2 CA certificates, 1 private key"),
      )
      .toBeVisible();
    await expect.element(card.getByText("Private key loaded")).toBeVisible();
    await expect.element(card.getByText("data.ca_chain[0]")).toBeVisible();
  });

  test("files above 5 MB are refused without being read", async () => {
    const screen = await render(<Workspace />);
    const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "huge.pem");
    await userEvent.upload(fileInput(screen.container), big);
    await expect
      .element(screen.getByRole("alert"))
      .toHaveTextContent("huge.pem is larger than 5 MB and was not read.");
    expect(engine.received).toEqual([]);
  });

  test("pasting anywhere adds an input, pasting into a field does not", async () => {
    const screen = await render(<Workspace />);
    const paste = (target: EventTarget, text: string): void => {
      const data = new DataTransfer();
      data.setData("text/plain", text);
      target.dispatchEvent(
        new ClipboardEvent("paste", {
          clipboardData: data,
          bubbles: true,
          cancelable: true,
        }),
      );
    };
    const field = screen.getByLabelText("Or paste text").element();
    paste(field, chainPem);
    expect(engine.received).toEqual([]);
    paste(document.body, chainPem);
    await expect
      .element(screen.getByRole("region", { name: "Pasted text" }))
      .toBeVisible();
  });

  test("inputs are removed one by one or all at once", async () => {
    const screen = await render(<Workspace />);
    const upload = fileInput(screen.container);
    await userEvent.upload(upload, [
      new File([chainPem], "a.pem"),
      new File([vaultResponse], "b.json"),
    ]);
    await expect
      .element(screen.getByRole("region", { name: "a.pem" }))
      .toBeVisible();
    await screen.getByRole("button", { name: "Remove a.pem" }).click();
    await expect
      .element(screen.getByRole("region", { name: "a.pem" }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("region", { name: "b.json" }))
      .toBeVisible();
    await screen.getByRole("button", { name: "Clear all" }).click();
    await expect.element(screen.getByText("Drop files here")).toBeVisible();
  });

  test("dropped folders are skipped with a notice", async () => {
    let addDropped:
      ReturnType<typeof useInputActions>["addDropped"] | undefined;
    function Harness() {
      addDropped = useInputActions().addDropped;
      return <InputPanel />;
    }
    const screen = await render(<Harness />);
    await addDropped?.([{ kind: "directory", name: "certs" }]);
    await expect
      .element(screen.getByRole("alert"))
      .toHaveTextContent("certs is a folder; add the files inside it instead.");
  });
});

describe("findings list", () => {
  test("explains a finding with translated parameters", async () => {
    const screen = await render(<Workspace />);
    await screen.getByLabelText("Or paste text").fill("Just some notes.");
    await screen.getByRole("button", { name: "Analyse" }).click();
    const row = screen.getByRole("button", { name: /Content not recognised/ });
    await row.click();
    await expect
      .element(screen.getByText(/text without PEM blocks/))
      .toBeVisible();

    usePreferences.setState({ locale: "de" });
    await expect
      .element(screen.getByText(/Text ohne PEM-Blöcke/))
      .toBeVisible();
  });
});
