// SPDX-License-Identifier: Apache-2.0
/**
 * Design gallery (decision S-01b-6): building blocks in all states, the
 * reference screen and the mockups of the main views, built from the real
 * tokens and components. Built separately into dist/design, served with the
 * same security headers as the app, never part of the Docker image.
 */
import { join } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { resolveBuildInfo } from "./config/build-info.ts";
import { securityHeaders } from "./config/security-headers.ts";
import { cspMetaPlugin } from "./config/vite-plugin.ts";

const buildInfo = resolveBuildInfo();

export default defineConfig({
  root: join(import.meta.dirname, "design"),
  base: "./",
  publicDir: join(import.meta.dirname, "public"),
  plugins: [react(), cspMetaPlugin()],
  define: {
    __APP_VERSION__: JSON.stringify(buildInfo.version),
    __APP_COMMIT__: JSON.stringify(buildInfo.commit),
  },
  build: {
    outDir: join(import.meta.dirname, "dist/design"),
    emptyOutDir: true,
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    target: "es2024",
    // The gallery shows every building block at once, and its live screens
    // bring the whole engine; it is never shipped. The app's size is
    // measured in the CI size report instead.
    chunkSizeWarningLimit: 2048,
  },
  server: {
    port: 5174,
    strictPort: true,
  },
  preview: {
    host: "127.0.0.1",
    port: 4174,
    strictPort: true,
    headers: securityHeaders(),
  },
});
