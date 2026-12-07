// SPDX-License-Identifier: Apache-2.0
import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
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
