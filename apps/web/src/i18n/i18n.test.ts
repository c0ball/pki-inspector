// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "vitest";
import { detectLocale, formatMessage, translate } from "./i18n.ts";
import { messagesDe } from "./messages.de.ts";
import { messagesEn } from "./messages.en.ts";

describe("i18n", () => {
  test("detects German only for de and de-*", () => {
    expect(detectLocale(["de-DE", "en"])).toBe("de");
    expect(detectLocale(["de"])).toBe("de");
    expect(detectLocale(["en-US", "de"])).toBe("en");
    expect(detectLocale(["dex"])).toBe("en");
    expect(detectLocale([])).toBe("en");
  });

  test("fills placeholders and leaves unknown ones visible", () => {
    expect(formatMessage("en", "{a} and {b}", { a: 1 })).toBe("1 and {b}");
  });

  test("selects plural forms per locale", () => {
    const message = {
      one: "{count} certificate",
      other: "{count} certificates",
    };
    expect(formatMessage("en", message, { count: 1 })).toBe("1 certificate");
    expect(formatMessage("en", message, { count: 2 })).toBe("2 certificates");
    expect(formatMessage("de", message, { count: 0 })).toBe("0 certificates");
  });

  test("translates from both catalogs", () => {
    expect(translate("en", "panel.findings.title")).toBe("Findings");
    expect(translate("de", "panel.findings.title")).toBe("Befunde");
  });

  test("both catalogs have the same keys", () => {
    expect(Object.keys(messagesDe).sort()).toEqual(
      Object.keys(messagesEn).sort(),
    );
  });
});
