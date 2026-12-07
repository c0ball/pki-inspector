// SPDX-License-Identifier: Apache-2.0
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import license from "rollup-plugin-license";
import type { Plugin } from "vite";
import { nginxSecurityHeaders, serializeCsp } from "./security-headers.ts";
import {
  isAllowedLicense,
  packageDependencyOf,
  type ThirdPartyCollector,
} from "./third-party-notices.ts";

/**
 * License scanning for one bundle. Used for the main bundle and, via
 * `worker.plugins`, for the separately built worker bundle. A dependency
 * with a license outside the allow list fails the build.
 */
export function thirdPartyLicensePlugin(
  collector: ThirdPartyCollector,
): Plugin {
  return license({
    thirdParty: {
      includePrivate: false,
      allow: {
        test: (dependency) => isAllowedLicense(dependency.license),
        failOnUnlicensed: true,
        failOnViolation: true,
      },
      output: (dependencies) => {
        collector.collect(dependencies);
      },
    },
  }) as Plugin;
}

/**
 * License scanning for packages that reach the build only as CSS and assets,
 * such as the font packages (S-01b-7): stylesheets and font files imported
 * from node_modules. rollup-plugin-license scans JavaScript chunks and misses
 * them. Same rule: a license outside the allow list fails the build.
 */
export function cssPackageLicensePlugin(
  collector: ThirdPartyCollector,
): Plugin {
  return {
    name: "pki-inspector:css-package-licenses",
    apply: "build",
    transform(_code, id) {
      const file = id.split("?", 1)[0] ?? id;
      if (!/\.(?:css|woff2?)$/u.test(file)) {
        return null;
      }
      const dependency = packageDependencyOf(file);
      if (dependency === null) {
        return null;
      }
      if (!isAllowedLicense(dependency.license)) {
        this.error(
          `License "${dependency.license ?? "none"}" of ${dependency.name ?? file} is not in the allow list`,
        );
      }
      collector.collect([dependency]);
      return null;
    },
  };
}

/**
 * Production build only (S-01-14): writes the CSP as the first element of
 * <head>. Used by the app and by the design gallery (S-01b-6), so both run
 * under the same policy. The dev server stays without CSP because hot module
 * replacement needs inline scripts and a WebSocket.
 */
export function cspMetaPlugin(): Plugin {
  return {
    name: "pki-inspector:csp-meta",
    apply: "build",
    transformIndexHtml() {
      return [
        {
          tag: "meta",
          attrs: {
            "http-equiv": "Content-Security-Policy",
            content: serializeCsp({ forMeta: true }),
          },
          injectTo: "head-prepend",
        },
      ];
    },
  };
}

/**
 * Production build only (S-01-14, S-01-19):
 * - generates `dist/nginx/security-headers.conf` next to the site output,
 * - writes `THIRD-PARTY-NOTICES.txt` for main and worker bundle.
 */
export function pkiInspectorBuildPlugin(
  collector: ThirdPartyCollector,
): Plugin {
  let outDir = "";
  return {
    name: "pki-inspector:build-artifacts",
    apply: "build",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const nginxSnippet = join(
        dirname(outDir),
        "nginx",
        "security-headers.conf",
      );
      mkdirSync(dirname(nginxSnippet), { recursive: true });
      writeFileSync(nginxSnippet, nginxSecurityHeaders());
      writeFileSync(
        join(outDir, "THIRD-PARTY-NOTICES.txt"),
        collector.render(),
      );
    },
  };
}
