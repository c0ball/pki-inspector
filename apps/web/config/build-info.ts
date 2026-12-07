// SPDX-License-Identifier: Apache-2.0
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../..",
);

export interface BuildInfo {
  readonly version: string;
  /** Short commit hash, or "unknown" when neither APP_COMMIT nor git is available. */
  readonly commit: string;
}

function readVersion(): string {
  const manifest: unknown = JSON.parse(
    readFileSync(join(repositoryRoot, "package.json"), "utf8"),
  );
  if (
    typeof manifest === "object" &&
    manifest !== null &&
    "version" in manifest &&
    typeof manifest.version === "string"
  ) {
    return manifest.version;
  }
  throw new Error("Root package.json has no version");
}

function readCommit(): string {
  const fromEnvironment = process.env.APP_COMMIT?.trim();
  if (
    fromEnvironment !== undefined &&
    /^[0-9a-f]{7,40}$/u.test(fromEnvironment)
  ) {
    return fromEnvironment.slice(0, 12);
  }
  try {
    return execFileSync("git", ["rev-parse", "--short=12", "HEAD"], {
      cwd: repositoryRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "unknown";
  }
}

export function resolveBuildInfo(): BuildInfo {
  return { version: readVersion(), commit: readCommit() };
}
