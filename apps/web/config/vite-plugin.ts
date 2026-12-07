// SPDX-License-Identifier: Apache-2.0
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import license from "rollup-plugin-license";
import type { Plugin } from "vite";
import { nginxSecurityHeaders, serializeCsp } from "./security-headers.ts";
import {
  isAllowedLicense,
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
 * Production build only (S-01-14, S-01-19):
 * - writes the CSP as the first element of <head>,
 * - generates `dist/nginx/security-headers.conf` next to the site output,
 * - writes `THIRD-PARTY-NOTICES.txt` for main and worker bundle.
 * The dev server stays without CSP because hot module replacement needs
 * inline scripts and a WebSocket.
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
