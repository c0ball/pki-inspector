// SPDX-License-Identifier: Apache-2.0
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Dependency } from "rollup-plugin-license";

/** Licenses third-party code in the bundles may use. Anything else fails the build. */
export const allowedLicenses: ReadonlySet<string> = new Set([
  "0BSD",
  "Apache-2.0",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "CC0-1.0",
  "EPL-2.0",
  "ISC",
  "MIT",
  // Fonts (S-01b-7): the SIL Open Font License allows bundling and
  // redistribution with software; the fonts must not be sold on their own.
  "OFL-1.1",
]);

/**
 * Checks a simple SPDX expression: with OR one allowed license suffices, with
 * AND (or a single license) all must be allowed.
 */
export function isAllowedLicense(expression: string | null): boolean {
  if (expression === null || expression.trim() === "") {
    return false;
  }
  const ids = expression
    .replace(/[()]/gu, " ")
    .split(/\s+/u)
    .filter((token) => token !== "" && token !== "AND" && token !== "OR");
  if (ids.length === 0) {
    return false;
  }
  return expression.includes(" OR ")
    ? ids.some((id) => allowedLicenses.has(id))
    : ids.every((id) => allowedLicenses.has(id));
}

function repositoryUrl(dependency: Dependency): string | null {
  const { repository } = dependency;
  if (repository === null) {
    return null;
  }
  return typeof repository === "string" ? repository : repository.url;
}

/**
 * Collects the dependencies of the main bundle and of the worker bundle, which
 * Vite builds separately, and renders one notices file for both.
 */
export function createThirdPartyCollector() {
  const dependencies = new Map<string, Dependency>();

  return {
    collect(found: readonly Dependency[]): void {
      for (const dependency of found) {
        const key = `${dependency.name ?? "?"}@${dependency.version ?? "?"}`;
        dependencies.set(key, dependency);
      }
    },

    render(): string {
      const entries = [...dependencies.values()].sort((a, b) =>
        (a.name ?? "").localeCompare(b.name ?? ""),
      );
      const separator = "-".repeat(72);
      const blocks = entries.map((dependency) => {
        const lines = [
          separator,
          `${dependency.name ?? "unknown"} ${dependency.version ?? ""}`.trim(),
          `License: ${dependency.license ?? "unknown"}`,
        ];
        const repository = repositoryUrl(dependency);
        if (repository !== null) {
          lines.push(`Repository: ${repository}`);
        }
        lines.push("");
        if (dependency.licenseText !== null) {
          lines.push(dependency.licenseText.trim(), "");
        }
        if (dependency.noticeText !== null) {
          lines.push(dependency.noticeText.trim(), "");
        }
        return lines.join("\n");
      });
      return [
        "PKI Inspector: third-party software notices",
        "",
        "This build bundles the following open-source packages. Their licenses",
        "and notices follow. PKI Inspector itself is licensed under the Apache",
        "License 2.0; see LICENSE and NOTICE in the source repository.",
        "",
        ...blocks,
      ].join("\n");
    },
  };
}

export type ThirdPartyCollector = ReturnType<typeof createThirdPartyCollector>;

const licenseFileNames = ["LICENSE", "LICENSE.md", "LICENSE.txt", "LICENCE"];
const noticeFileNames = ["NOTICE", "NOTICE.md", "NOTICE.txt"];

function readFirstExisting(
  directory: string,
  names: readonly string[],
): string | null {
  for (const name of names) {
    const path = join(directory, name);
    if (existsSync(path)) {
      return readFileSync(path, "utf8");
    }
  }
  return null;
}

interface PackageJson {
  readonly name?: string;
  readonly version?: string;
  readonly description?: string;
  readonly license?: string;
  readonly homepage?: string;
  readonly private?: boolean;
  readonly repository?:
    string | { readonly type: string; readonly url: string };
}

/**
 * Finds the npm package a file in node_modules belongs to and describes it
 * like rollup-plugin-license does. Needed for packages that contribute only
 * CSS and assets (fonts), which the bundle scan of rollup-plugin-license
 * never sees. Returns null for files outside node_modules.
 */
export function packageDependencyOf(file: string): Dependency | null {
  if (!file.includes("/node_modules/")) {
    return null;
  }
  let directory = dirname(file);
  while (directory.includes("/node_modules/")) {
    const manifestPath = join(directory, "package.json");
    if (existsSync(manifestPath)) {
      const manifest = JSON.parse(
        readFileSync(manifestPath, "utf8"),
      ) as PackageJson;
      if (manifest.name !== undefined) {
        const dependency: Dependency = {
          name: manifest.name,
          version: manifest.version ?? null,
          description: manifest.description ?? null,
          license: manifest.license ?? null,
          licenseText: readFirstExisting(directory, licenseFileNames),
          noticeText: readFirstExisting(directory, noticeFileNames),
          repository: manifest.repository ?? null,
          homepage: manifest.homepage ?? null,
          private: manifest.private ?? false,
          maintainers: [],
          author: null,
          contributors: [],
          text: () => `${manifest.name ?? ""} ${manifest.version ?? ""}`,
        };
        return dependency;
      }
    }
    directory = dirname(directory);
  }
  return null;
}
