// SPDX-License-Identifier: Apache-2.0
import { userEvent } from "vitest/browser";
import { beforeEach, describe, expect, test } from "vitest";
import { render } from "vitest-browser-react";
import { resetPreferences } from "../../test-utils.ts";
import { isValidHost, isValidPort, opensslCommand } from "./serverChain.ts";
import { ServerChainHint } from "./ServerChainHint.tsx";

beforeEach(() => {
  resetPreferences("en");
});

describe("OpenSSL hint", () => {
  test("the command uses SNI for names, not for addresses", () => {
    expect(opensslCommand("example.org", "443", "unix")).toBe(
      "openssl s_client -connect example.org:443 -servername example.org -showcerts </dev/null",
    );
    expect(opensslCommand("10.0.0.1", "8443", "windows")).toBe(
      "echo | openssl s_client -connect 10.0.0.1:8443 -showcerts",
    );
    expect(opensslCommand("[2001:db8::1]", "443", "unix")).toBe(
      "openssl s_client -connect [2001:db8::1]:443 -showcerts </dev/null",
    );
  });

  test("hosts and ports reject anything a shell would interpret", () => {
    for (const host of [
      "example.org",
      "a-b.example.test",
      "10.0.0.1",
      "[::1]",
    ]) {
      expect(isValidHost(host), host).toBe(true);
    }
    for (const host of [
      "example.org; rm -rf ~",
      "$(id)",
      "`id`",
      "a b",
      "example.org|cat",
      "-servername",
      "example.org>/tmp/x",
      "[::1]; id",
    ]) {
      expect(isValidHost(host), host).toBe(false);
    }
    expect(isValidPort("443")).toBe(true);
    expect(isValidPort("0")).toBe(false);
    expect(isValidPort("65536")).toBe(false);
    expect(isValidPort("44;3")).toBe(false);
  });

  test("the hint builds the command from host and port and keeps the last valid host", async () => {
    const screen = await render(<ServerChainHint />);
    const toggle = screen.getByRole("button", {
      name: "Get a server's chain with OpenSSL",
    });
    await expect.element(toggle).toHaveAttribute("aria-expanded", "false");
    await toggle.click();
    const code = () => document.querySelector("code")?.textContent ?? "";
    expect(code()).toContain("-connect example.com:443");
    await userEvent.fill(
      screen.getByLabelText("Host").element(),
      "intranet.example.org",
    );
    await userEvent.fill(screen.getByLabelText("Port").element(), "8443");
    expect(code()).toContain("-connect intranet.example.org:8443");
    await userEvent.fill(
      screen.getByLabelText("Host").element(),
      "evil; rm -rf ~",
    );
    await expect.element(screen.getByText(/Only a host name/)).toBeVisible();
    expect(code()).toContain("intranet.example.org");
    expect(code()).not.toContain("rm");
    await screen.getByRole("radio", { name: "Windows" }).click();
    expect(code().startsWith("echo | openssl")).toBe(true);
    await expect
      .element(screen.getByRole("button", { name: "Copy command" }))
      .toBeVisible();
  });
});
