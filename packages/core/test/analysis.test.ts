// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "vitest";
import { compareNames } from "../src/analysis/names.ts";
import { validityAt } from "../src/analysis/validity.ts";
import type {
  NameInfo,
  RelativeDistinguishedNameValue,
  StringType,
} from "../src/model/objects.ts";
import { normalizeName } from "../src/parse/name.ts";

function name(
  values: readonly (readonly [string, string, StringType])[][],
  der: number,
): NameInfo {
  const rdns = values.map((rdn) =>
    rdn.map(([type, value, stringType]): RelativeDistinguishedNameValue => ({
      type,
      value,
      stringType,
    })),
  );
  return {
    der: Uint8Array.of(der),
    display: "",
    normalized: normalizeName(rdns),
    rdns,
  };
}

describe("name comparison (S-04-3)", () => {
  const CN = "2.5.4.3";
  const O = "2.5.4.10";

  test("equal bytes match", () => {
    expect(
      compareNames(
        name([[[CN, "A", "UTF8String"]]], 1),
        name([[[CN, "A", "UTF8String"]]], 1),
      ),
    ).toBe("match");
  });

  test("case, spaces and string type differ only in encoding", () => {
    const a = name(
      [
        [[O, "Example  Corp ", "PrintableString"]],
        [[CN, "CA 1", "PrintableString"]],
      ],
      1,
    );
    const b = name(
      [[[O, "example corp", "UTF8String"]], [[CN, "ca 1", "UTF8String"]]],
      2,
    );
    expect(compareNames(a, b)).toBe("match-encoding-differs");
  });

  test("multi-valued RDNs compare as sets", () => {
    const a = name(
      [
        [
          [CN, "x", "UTF8String"],
          [O, "y", "UTF8String"],
        ],
      ],
      1,
    );
    const b = name(
      [
        [
          [O, "y", "UTF8String"],
          [CN, "x", "UTF8String"],
        ],
      ],
      2,
    );
    expect(compareNames(a, b)).toBe("match-encoding-differs");
  });

  test("other values or order of RDNs do not match", () => {
    expect(
      compareNames(
        name([[[CN, "A", "UTF8String"]]], 1),
        name([[[CN, "B", "UTF8String"]]], 2),
      ),
    ).toBe("mismatch");
    const a = name([[[O, "y", "UTF8String"]], [[CN, "x", "UTF8String"]]], 1);
    const b = name([[[CN, "x", "UTF8String"]], [[O, "y", "UTF8String"]]], 2);
    expect(compareNames(a, b)).toBe("mismatch");
  });
});

describe("expires-soon threshold (S-04-8)", () => {
  test("90 days of lifetime warn 30 days before the end", () => {
    const v = validityAt(
      "2027-01-01T00:00:00Z",
      "2027-04-01T00:00:00Z",
      "2027-03-05T00:00:00Z",
    );
    expect(v).toEqual({ state: "expiring", days: 27, threshold: 30 });
  });

  test("six days of lifetime warn two days before the end", () => {
    expect(
      validityAt(
        "2027-01-01T00:00:00Z",
        "2027-01-07T00:00:00Z",
        "2027-01-04T00:00:00Z",
      ).state,
    ).toBe("valid");
    expect(
      validityAt(
        "2027-01-01T00:00:00Z",
        "2027-01-07T00:00:00Z",
        "2027-01-05T12:00:00Z",
      ),
    ).toEqual({
      state: "expiring",
      days: 1,
      threshold: 2,
    });
  });

  test("both bounds belong to the validity", () => {
    expect(
      validityAt(
        "2027-01-01T00:00:00Z",
        "2030-01-01T00:00:00Z",
        "2027-01-01T00:00:00Z",
      ).state,
    ).toBe("valid");
    expect(
      validityAt(
        "2020-01-01T00:00:00Z",
        "2027-01-01T00:00:00Z",
        "2027-01-01T00:00:00.001Z",
      ).state,
    ).toBe("expired");
  });
});
