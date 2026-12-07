// SPDX-License-Identifier: Apache-2.0
import { beforeEach, describe, expect, test } from "vitest";
import { render } from "vitest-browser-react";
import { useEngine } from "../state/engine.ts";
import { usePreferences } from "../state/preferences.ts";
import { resetPreferences } from "../test-utils.ts";
import { EngineErrorBanner } from "./EngineErrorBanner.tsx";

describe("engine error banner", () => {
  beforeEach(() => {
    resetPreferences("en");
    useEngine.setState({ error: null });
  });

  test("explains a timeout with the input names in local quotation marks", async () => {
    useEngine.setState({
      error: {
        kind: "timeout",
        inputNames: ["evil.der", "b.pem"],
        seconds: 10,
      },
    });
    const screen = await render(<EngineErrorBanner />);
    const alert = screen.getByRole("alert");
    await expect.element(alert).toBeVisible();
    expect(alert.element().textContent).toContain(
      "The analysis of “evil.der”, “b.pem” was stopped after 10 seconds.",
    );

    usePreferences.setState({ locale: "de" });
    await expect.element(alert).toBeVisible();
    await expect
      .poll(() => alert.element().textContent)
      .toContain(
        "Die Analyse von „evil.der“, „b.pem“ wurde nach 10 Sekunden abgebrochen.",
      );
  });

  test("can be dismissed", async () => {
    useEngine.setState({ error: { kind: "crashed" } });
    const screen = await render(<EngineErrorBanner />);
    await screen.getByRole("button", { name: "Dismiss" }).click();
    await expect.element(screen.getByRole("alert")).not.toBeInTheDocument();
    expect(useEngine.getState().error).toBeNull();
  });
});
