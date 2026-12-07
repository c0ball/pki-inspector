// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type JSHandle, type Page } from "@playwright/test";
import { trackCspViolations, trackErrors } from "./support.ts";

const corpus = join(import.meta.dirname, "../../../corpus");
const vaultJson = join(corpus, "vault/v1-issue-json-ec/response.json");
const chainPem = join(corpus, "formats/pem-lf/chain.pem");
const utf16Pem = join(corpus, "formats/utf16-bom/chain.pem");

/** Uses the file input behind "Choose files" / "Add files". */
async function chooseFiles(page: Page, ...files: string[]): Promise<void> {
  await page.locator('input[type="file"]').first().setInputFiles(files);
}

/** Fires the drag events a real drop sends, at the drop zone. */
async function dropOn(
  page: Page,
  dataTransfer: JSHandle<DataTransfer>,
): Promise<void> {
  const zone = page.getByText("Drop files here");
  await zone.dispatchEvent("dragenter", { dataTransfer });
  await zone.dispatchEvent("dragover", { dataTransfer });
  await zone.dispatchEvent("drop", { dataTransfer });
}

test.describe("input and recognition", () => {
  test("a Vault response yields its summary and the key notice, offline and within the CSP", async ({
    page,
  }) => {
    const errors = trackErrors(page);
    const cspViolations = await trackCspViolations(page);
    await page.goto("/");
    await expect(page.getByText("Drop files here")).toBeVisible();
    await page.waitForLoadState("networkidle");
    const requests: string[] = [];
    page.on("request", (request) => {
      // WebKit reports reads of the dropped File as blob: requests; those never leave the browser.
      if (!request.url().startsWith("blob:")) {
        requests.push(request.url());
      }
    });

    await chooseFiles(page, vaultJson);
    const card = page.getByRole("region", { name: "response.json" });
    await expect(card.getByText("Vault JSON, 5 parts")).toBeVisible();
    await expect(
      card.getByText("1 certificate, 2 CA certificates, 1 private key"),
    ).toBeVisible();
    await expect(card.getByText("Private key loaded")).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Input contains a private key/ }),
    ).toBeVisible();

    expect(requests).toEqual([]);
    expect(await cspViolations()).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("a dropped file is added", async ({ page, browserName }) => {
    test.skip(
      browserName === "chromium",
      "Chromium gives files in a synthetic DataTransfer no file system entry, so React Aria skips them",
    );
    await page.goto("/");
    const text = readFileSync(chainPem, "utf8");
    const dataTransfer = await page.evaluateHandle((content) => {
      const data = new DataTransfer();
      data.items.add(
        new File([content], "dropped.pem", { type: "application/x-pem-file" }),
      );
      return data;
    }, text);
    await dropOn(page, dataTransfer);
    await expect(
      page
        .getByRole("region", { name: "dropped.pem" })
        .getByText("3 certificates"),
    ).toBeVisible();
  });

  test("dropped text is added", async ({ page }) => {
    await page.goto("/");
    const text = readFileSync(chainPem, "utf8");
    const dataTransfer = await page.evaluateHandle((content) => {
      const data = new DataTransfer();
      data.setData("text/plain", content);
      return data;
    }, text);
    await dropOn(page, dataTransfer);
    await expect(
      page
        .getByRole("region", { name: "Pasted text" })
        .getByText("3 certificates"),
    ).toBeVisible();
  });

  test("pasted text is recognised, in the field and anywhere in the app", async ({
    page,
    context,
    browserName,
  }) => {
    if (browserName === "chromium") {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    }
    await page.goto("/");
    const text = readFileSync(chainPem, "utf8");
    await page.getByLabel("Or paste text").fill(text);
    await page.getByRole("button", { name: "Analyse" }).click();
    await expect(
      page
        .getByRole("region", { name: "Pasted text" })
        .getByText("3 certificates"),
    ).toBeVisible();

    // A real paste with the keyboard while no field has the focus.
    await page.getByRole("banner").getByText("PKI Inspector").click();
    await page.evaluate(
      (content) => navigator.clipboard.writeText(content),
      text,
    );
    await page.keyboard.press("ControlOrMeta+V");
    await expect(
      page.getByRole("region", { name: "Pasted text 2" }),
    ).toBeVisible();
  });

  test("a UTF-16 file with BOM is read", async ({ page }) => {
    await page.goto("/");
    await chooseFiles(page, utf16Pem);
    await expect(
      page.getByRole("region", { name: "chain.pem" }).getByText("PEM, 3 parts"),
    ).toBeVisible();
  });

  test("a file above 5 MB is refused without being read", async ({ page }) => {
    await page.goto("/");
    await page
      .locator('input[type="file"]')
      .first()
      .setInputFiles({
        name: "huge.pem",
        mimeType: "application/x-pem-file",
        buffer: Buffer.alloc(5 * 1024 * 1024 + 1, 0x41),
      });
    await expect(page.getByRole("alert")).toHaveText(
      /huge\.pem is larger than 5 MB and was not read\./,
    );
    await expect(page.getByRole("region", { name: "huge.pem" })).toHaveCount(0);
  });

  test("inputs are removed one by one and all at once", async ({ page }) => {
    await page.goto("/");
    await chooseFiles(page, vaultJson, chainPem);
    await expect(page.getByRole("region", { name: "chain.pem" })).toBeVisible();
    await page.getByRole("button", { name: "Remove chain.pem" }).click();
    await expect(page.getByRole("region", { name: "chain.pem" })).toHaveCount(
      0,
    );
    await expect(
      page.getByRole("region", { name: "response.json" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Clear all" }).click();
    await expect(page.getByText("Drop files here")).toBeVisible();
    await expect(page.getByText("No findings.")).toBeVisible();
  });
});
