// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "vitest";
import { knownOids, oidEntry, oidName } from "../src/oid/oids.ts";
import { oidTextsDe } from "../src/oid/texts.de.ts";
import { oidTextsEn } from "../src/oid/texts.en.ts";

describe("OID directory", () => {
  const extensions = knownOids().filter(
    (oid) => oidEntry(oid)?.group === "extension",
  );

  test("every extension is explained in English and German", () => {
    expect(Object.keys(oidTextsEn).sort()).toEqual([...extensions].sort());
    expect(Object.keys(oidTextsDe).sort()).toEqual([...extensions].sort());
  });

  test("unknown OIDs keep their dotted form", () => {
    expect(oidName("1.2.3.4.5")).toBe("1.2.3.4.5");
    expect(oidName("2.5.29.17")).toBe("Subject Alternative Name");
  });

  test("algorithms outside the MVP are marked as not verifiable", () => {
    expect(oidEntry("1.3.101.113")?.verifiable).toBe(false);
    expect(oidEntry("1.3.36.3.3.2.8.1.1.7")?.verifiable).toBe(false);
    expect(oidEntry("1.2.840.10045.4.3.2")?.verifiable).toBeUndefined();
  });
});
