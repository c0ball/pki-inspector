// SPDX-License-Identifier: Apache-2.0
/**
 * Turns a Vitest json-summary coverage file into a Markdown table for the
 * GitHub Actions job summary.
 *
 *   node scripts/coverage-summary.ts packages/core/coverage/coverage-summary.json
 */
import { existsSync, readFileSync } from "node:fs";

interface Metric {
  readonly total: number;
  readonly covered: number;
  readonly pct: number;
}

const file = process.argv[2];
if (file === undefined) {
  console.error(
    "usage: node scripts/coverage-summary.ts <coverage-summary.json>",
  );
  process.exit(2);
}
if (!existsSync(file)) {
  console.log(`Coverage summary not found: \`${file}\``);
  process.exit(0);
}

const summary = JSON.parse(readFileSync(file, "utf8")) as {
  total: Record<"lines" | "statements" | "functions" | "branches", Metric>;
};

console.log("## Coverage of packages/core\n");
console.log("| Metric | Covered | Total | % |");
console.log("| --- | ---: | ---: | ---: |");
for (const name of ["lines", "statements", "functions", "branches"] as const) {
  const metric = summary.total[name];
  console.log(
    `| ${name} | ${String(metric.covered)} | ${String(metric.total)} | ${metric.pct.toFixed(1)} |`,
  );
}
