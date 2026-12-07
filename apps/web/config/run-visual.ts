// SPDX-License-Identifier: Apache-2.0
/**
 * Runs the visual regression tests in the pinned Playwright container, so
 * local baselines match CI (S-01b-9). Usage from apps/web:
 *   node config/run-visual.ts            compare with the baselines
 *   node config/run-visual.ts --update   write new baselines
 * The repository is mounted; node_modules and build output stay in
 * container volumes, so the host's macOS binaries are never touched.
 */
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { visualImage } from "./visual-image.ts";

const repoRoot = join(import.meta.dirname, "..", "..", "..");
const update = process.argv.includes("--update");

const isolated = [
  "node_modules",
  "apps/web/node_modules",
  "apps/web/dist",
  "packages/core/node_modules",
  "tools/corpus-gen/node_modules",
];

const command = [
  "npm install --global pnpm@12.26.0 --silent",
  "pnpm install --frozen-lockfile --reporter=silent",
  `pnpm --filter @pki-inspector/web exec playwright test --config playwright.visual.config.ts${update ? " --update-snapshots" : ""}`,
].join(" && ");

const result = spawnSync(
  "docker",
  [
    "run",
    "--rm",
    "--init",
    // CI runs on amd64; Skia rasterises text slightly differently on arm64,
    // so Apple Silicon emulates amd64 to get the same pixels.
    "--platform",
    "linux/amd64",
    "--ipc=host",
    "-v",
    `${repoRoot}:/work`,
    ...isolated.flatMap((dir) => ["-v", `/work/${dir}`]),
    "-v",
    "pki-inspector-pnpm-store-amd64:/root/.local/share/pnpm/store",
    "-w",
    "/work",
    visualImage,
    "bash",
    "-c",
    command,
  ],
  { stdio: "inherit" },
);

process.exit(result.status ?? 1);
