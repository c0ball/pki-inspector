// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { visualImage } from "./visual-image.ts";

const webRoot = join(import.meta.dirname, "..");
const repoRoot = join(webRoot, "..", "..");

describe("visual test image", () => {
  test("matches the Playwright version of the project", () => {
    const manifest = JSON.parse(
      readFileSync(join(webRoot, "package.json"), "utf8"),
    ) as { devDependencies: Record<string, string> };
    const version = manifest.devDependencies["@playwright/test"];
    expect(visualImage).toContain(`/playwright:v${version ?? "?"}-`);
    expect(visualImage).toMatch(/@sha256:[0-9a-f]{64}$/u);
  });

  test("is the image the CI job runs in", () => {
    const workflow = readFileSync(
      join(repoRoot, ".github", "workflows", "ci.yml"),
      "utf8",
    );
    expect(workflow).toContain(`image: ${visualImage}`);
  });

  test("is the image the end-to-end tests run in", () => {
    const workflow = readFileSync(
      join(repoRoot, ".github", "workflows", "ci.yml"),
      "utf8",
    );
    expect(workflow).toContain(`PLAYWRIGHT_IMAGE: ${visualImage}`);
  });
});
