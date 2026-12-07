// SPDX-License-Identifier: Apache-2.0
/**
 * Proves that the lint rules guarding the architecture actually fire. Writes
 * deliberately broken files, lints them with the real configuration, deletes
 * them again and fails if an expected error is missing.
 *
 *   pnpm lint:probe
 */
import { rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SPDX = "// SPDX-License-Identifier: Apache-2.0";

interface Probe {
  readonly file: string;
  readonly source: string;
  readonly expectedRule: string;
}

const probes: readonly Probe[] = [
  {
    file: "packages/core/src/lint-probe-boundary.ts",
    source: `${SPDX}\nimport { App } from "../../../apps/web/src/app/App.tsx";\nexport const probe = App;\n`,
    expectedRule: "boundaries/dependencies",
  },
  {
    file: "packages/core/src/lint-probe-spdx.ts",
    source: "export const probe = 1;\n",
    expectedRule: "local/spdx-header",
  },
  {
    file: "apps/web/src/lint-probe-html.tsx",
    source: `${SPDX}\nexport function Probe() {\n  return <div dangerouslySetInnerHTML={{ __html: "x" }} />;\n}\n`,
    expectedRule: "no-restricted-syntax",
  },
];

async function main(): Promise<void> {
  const paths = probes.map((probe) => join(root, probe.file));
  try {
    probes.forEach((probe, index) => {
      writeFileSync(paths[index] ?? "", probe.source);
    });
    const results = await new ESLint({ cwd: root }).lintFiles(paths);
    let failed = false;
    for (const probe of probes) {
      const result = results.find(
        (entry) => relative(root, entry.filePath) === probe.file,
      );
      const rules = new Set(result?.messages.map((message) => message.ruleId));
      const ok = rules.has(probe.expectedRule);
      failed ||= !ok;
      console.log(
        `${ok ? "ok     " : "MISSING"} ${probe.expectedRule} in ${probe.file}`,
      );
    }
    if (failed) {
      process.exitCode = 1;
    }
  } finally {
    for (const path of paths) {
      rmSync(path, { force: true });
    }
  }
}

await main();
