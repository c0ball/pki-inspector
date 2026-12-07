// SPDX-License-Identifier: Apache-2.0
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
