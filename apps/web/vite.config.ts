// SPDX-License-Identifier: Apache-2.0
import { join } from "node:path";
import react from "@vitejs/plugin-react";
import optimizeLocales from "@react-aria/optimize-locales-plugin";
import { defineConfig } from "vite";
import { resolveBuildInfo } from "./config/build-info.ts";
import { securityHeaders } from "./config/security-headers.ts";
import { createThirdPartyCollector } from "./config/third-party-notices.ts";
import {
  cspMetaPlugin,
  cssPackageLicensePlugin,
  pkiInspectorBuildPlugin,
  thirdPartyLicensePlugin,
} from "./config/vite-plugin.ts";

const buildInfo = resolveBuildInfo();
const thirdParty = createThirdPartyCollector();

export default defineConfig({
  // Relative asset URLs, so the static files work under any path.
  base: "./",
  plugins: [
    // React Aria ships its texts in 30+ languages; keep the app's two (S-04-10).
    optimizeLocales.vite({ locales: ["de-DE", "en-US"] }),
    react(),
    thirdPartyLicensePlugin(thirdParty),
    cssPackageLicensePlugin(thirdParty),
    cspMetaPlugin(),
    pkiInspectorBuildPlugin(thirdParty),
  ],
  define: {
    __APP_VERSION__: JSON.stringify(buildInfo.version),
    __APP_COMMIT__: JSON.stringify(buildInfo.commit),
  },
  build: {
    outDir: join(import.meta.dirname, "dist/site"),
    emptyOutDir: true,
    // No data: URIs: the CSP allows images and fonts from 'self' only.
    assetsInlineLimit: 0,
    // The polyfill would fall back to fetch(), which connect-src 'none' blocks.
    modulePreload: { polyfill: false },
    target: "es2024",
  },
  worker: {
    format: "es",
    plugins: () => [thirdPartyLicensePlugin(thirdParty)],
  },
  preview: {
    host: "127.0.0.1",
    port: 4173,
    strictPort: true,
    // Host name the E2E test uses to reach an insecure (non-localhost) origin.
    allowedHosts: ["pki-inspector.test"],
    headers: securityHeaders(),
  },
});
