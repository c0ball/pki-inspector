// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "vitest";
import {
  elapsedShare,
  formatDate,
  formatDateTime,
  formatRelative,
} from "./date.ts";
import { groupHex, hexLines, hexToDecimal } from "./hex.ts";
import { countUnsafe, segmentUnsafe } from "./unsafe.ts";

describe("hex formatting", () => {
  test("groups bytes and ignores existing separators", () => {
    expect(groupHex("AEE2FD")).toBe("AE E2 FD");
    expect(groupHex("ae:e2:fd")).toBe("ae e2 fd");
    expect(groupHex("")).toBe("");
  });

  test("splits a SHA-256 fingerprint into two lines of 16 bytes", () => {
    const sha256 = "AB".repeat(32);
    const lines = hexLines(sha256);
    expect(lines).toHaveLength(2);
    expect(lines[0]?.split(" ")).toHaveLength(16);
  });

  test("balances shorter values over the lines they need", () => {
    const sha1 = hexLines("CD".repeat(20));
    expect(sha1.map((line) => line.split(" ").length)).toEqual([10, 10]);
    expect(hexLines("EF".repeat(16))).toHaveLength(1);
    expect(hexLines("")).toEqual([]);
  });

  test("converts serial numbers of any length to decimal", () => {
    expect(hexToDecimal("FF")).toBe("255");
    expect(hexToDecimal("244F3A4855E87D3D93FD1FE7E54F382A")).toBe(
      "48263581410853223687798245641440671786",
    );
    expect(hexToDecimal("01:00")).toBe("256");
  });
});

describe("date formatting", () => {
  const check = "2026-12-07T10:00:00Z";

  test("writes absolute times in UTC in both languages", () => {
    expect(formatDateTime("2026-12-19T09:14:00Z", "en")).toBe(
      "19 Dec 2026, 09:14 UTC",
    );
    expect(formatDateTime("2026-12-19T09:14:00Z", "de")).toBe(
      "19.12.2026, 09:14 UTC",
    );
    expect(formatDate("2031-03-14T00:00:00Z", "en")).toBe("14 Mar 2031");
  });

  test("states the distance to the check time, not to the clock", () => {
    expect(formatRelative("2026-12-19T09:14:00Z", check, "en")).toBe(
      "in 12 days",
    );
    expect(formatRelative("2026-12-19T09:14:00Z", check, "de")).toBe(
      "in 12 Tagen",
    );
    expect(formatRelative("2026-12-06T10:00:00Z", check, "en")).toBe(
      "yesterday",
    );
    expect(formatRelative("2031-03-14T00:00:00Z", check, "en")).toBe(
      "in 4 years",
    );
    expect(formatRelative("2026-09-01T00:00:00Z", check, "de")).toBe(
      "vor 3 Monaten",
    );
  });

  test("computes the elapsed share of the validity period", () => {
    expect(
      elapsedShare(
        "2026-01-01T00:00:00Z",
        "2026-01-11T00:00:00Z",
        "2026-01-06T00:00:00Z",
      ),
    ).toBeCloseTo(0.5);
    expect(
      elapsedShare(
        "2026-01-01T00:00:00Z",
        "2026-01-11T00:00:00Z",
        "2027-01-01T00:00:00Z",
      ),
    ).toBe(1);
    expect(
      elapsedShare(
        "2026-01-01T00:00:00Z",
        "2026-01-11T00:00:00Z",
        "2025-01-01T00:00:00Z",
      ),
    ).toBe(0);
  });
});

describe("unsafe characters", () => {
  test("keeps ordinary text, including non-Latin scripts and emoji", () => {
    expect(segmentUnsafe("Müller GmbH – 東京 🔐")).toEqual([
      { kind: "text", text: "Müller GmbH – 東京 🔐" },
    ]);
  });

  test("marks a right-to-left override instead of applying it", () => {
    const segments = segmentUnsafe("invoice‮txt.exe");
    expect(segments).toEqual([
      { kind: "text", text: "invoice" },
      {
        kind: "unsafe",
        char: "‮",
        code: "U+202E",
        name: "RIGHT-TO-LEFT OVERRIDE",
      },
      { kind: "text", text: "txt.exe" },
    ]);
  });

  test("marks controls, zero-width and tag characters", () => {
    expect(countUnsafe("a\u0000b​c\u0085d﻿e\u{E0041}")).toBe(5);
    const [, nul] = segmentUnsafe("a\u0000");
    expect(nul).toMatchObject({ code: "U+0000", name: "NULL" });
    const [, nel] = segmentUnsafe("a\u0085");
    expect(nel).toMatchObject({ name: "CONTROL CHARACTER" });
  });
});
