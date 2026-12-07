// SPDX-License-Identifier: Apache-2.0
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Dependency } from "rollup-plugin-license";
import { describe, expect, test } from "vitest";
import {
  createThirdPartyCollector,
  isAllowedLicense,
  packageDependencyOf,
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
    expect(isAllowedLicense("OFL-1.1")).toBe(true);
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

  test("finds the package of a CSS file in node_modules", () => {
    const root = mkdtempSync(join(tmpdir(), "notices-"));
    const packageDir = join(root, "node_modules", "@fontsource", "demo-font");
    mkdirSync(join(packageDir, "files"), { recursive: true });
    writeFileSync(
      join(packageDir, "package.json"),
      JSON.stringify({
        name: "@fontsource/demo-font",
        version: "5.3.1",
        license: "OFL-1.1",
      }),
    );
    writeFileSync(
      join(packageDir, "LICENSE"),
      "SIL OPEN FONT LICENSE Version 1.1",
    );
    const found = packageDependencyOf(join(packageDir, "latin-400.css"));
    expect(found?.name).toBe("@fontsource/demo-font");
    expect(found?.version).toBe("5.3.1");
    expect(found?.license).toBe("OFL-1.1");
    expect(found?.licenseText).toContain("SIL OPEN FONT LICENSE");
  });

  test("ignores files outside node_modules", () => {
    expect(
      packageDependencyOf("/repo/apps/web/src/styles/tokens.css"),
    ).toBeNull();
  });
});
