// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig, type Plugin } from "vitest/config";

/**
 * `?bytes` imports a file unchanged as Base64, so browser tests can read
 * binary corpus inputs (DER, PKCS#7) that Vite cannot inline as assets.
 */
function bytesQuery(): Plugin {
  return {
    name: "pki-inspector:bytes-query",
    enforce: "pre",
    load(id) {
      const [file, query] = id.split("?");
      if (file === undefined || query !== "bytes") {
        return null;
      }
      const base64 = readFileSync(file).toString("base64");
      return `export default ${JSON.stringify(base64)};`;
    },
  };
}

export default defineConfig({
  plugins: [react(), bytesQuery()],
  // Pre-bundle these up front: discovering them mid-run reloads the page and
  // loads React twice.
  optimizeDeps: {
    include: [
      "@phosphor-icons/react",
      "react-aria-components",
      "react",
      "react-dom",
      "react-dom/client",
      "zustand",
      "zustand/middleware",
    ],
  },
  define: {
    __APP_VERSION__: JSON.stringify("0.0.0-test"),
    __APP_COMMIT__: JSON.stringify("0123456789ab"),
  },
  test: {
    projects: [
      {
        test: {
          name: "config",
          environment: "node",
          include: ["config/**/*.test.ts"],
        },
      },
      {
        test: {
          name: "browser",
          include: ["src/**/*.test.{ts,tsx}"],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
  },
});
