// SPDX-License-Identifier: Apache-2.0
import type { Dependency } from "rollup-plugin-license";
import { describe, expect, test } from "vitest";
import {
  createThirdPartyCollector,
  isAllowedLicense,
} from "./third-party-notices.ts";

function dependency(
  name: string,
  version: string,
  license: string,
): Dependency {
  return {
    name,
    version,
    license,
    licenseText: `${license} text of ${name}`,
    noticeText: null,
    maintainers: [],
    description: null,
    repository: { type: "git", url: `https://example.test/${name}` },
    homepage: null,
    private: false,
    author: null,
    contributors: [],
    text: () => "",
  };
}

describe("third-party notices", () => {
  test("accepts permissive licenses and simple SPDX expressions", () => {
    expect(isAllowedLicense("MIT")).toBe(true);
    expect(isAllowedLicense("(MIT OR GPL-3.0-only)")).toBe(true);
    expect(isAllowedLicense("EPL-2.0 OR GPL-3.0-or-later")).toBe(true);
    expect(isAllowedLicense("MIT AND BSD-3-Clause")).toBe(true);
  });

  test("rejects copyleft-only, missing and combined disallowed licenses", () => {
    expect(isAllowedLicense("GPL-3.0-only")).toBe(false);
    expect(isAllowedLicense("MIT AND GPL-3.0-only")).toBe(false);
    expect(isAllowedLicense(null)).toBe(false);
    expect(isAllowedLicense("")).toBe(false);
  });

  test("merges main and worker dependencies without duplicates", () => {
    const collector = createThirdPartyCollector();
    collector.collect([dependency("react", "19.3.1", "MIT")]);
    collector.collect([
      dependency("react", "19.3.1", "MIT"),
      dependency("asn1js", "4.1.0", "BSD-3-Clause"),
    ]);
    const text = collector.render();
    expect(text.match(/^react 19\.3\.1$/gmu)).toHaveLength(1);
    expect(text).toContain("asn1js 4.1.0");
    expect(text.indexOf("asn1js")).toBeLessThan(text.indexOf("react 19"));
    expect(text).toContain("Repository: https://example.test/asn1js");
  });
});
