// SPDX-License-Identifier: Apache-2.0
/**
 * Prints a Markdown table of the files the app loads at start (index.html,
 * what it references, and the worker). Sizes are reported only; there is no
 * limit (decision on W9).
 *
 *   node scripts/size-report.ts <site directory>
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const siteDir = process.argv[2];
if (siteDir === undefined) {
  console.error("usage: node scripts/size-report.ts <site directory>");
  process.exit(2);
}

const html = readFileSync(join(siteDir, "index.html"), "utf8");
const referenced = [...html.matchAll(/(?:src|href)="\.?\/?([^"]+)"/gu)]
  .map((match) => match[1] ?? "")
  .filter((path) => !path.startsWith("http") && path !== "");
const workers = readdirSync(join(siteDir, "assets"))
  .filter((name) => name.includes("worker") && name.endsWith(".js"))
  .map((name) => `assets/${name}`);

const files = ["index.html", ...new Set([...referenced, ...workers])];
const rows = files.map((file) => {
  const path = join(siteDir, file);
  const raw = statSync(path).size;
  const gzip = gzipSync(readFileSync(path)).length;
  return { file, raw, gzip };
});

const kib = (bytes: number): string => `${(bytes / 1024).toFixed(1)} KiB`;
const total = rows.reduce(
  (sum, row) => ({ raw: sum.raw + row.raw, gzip: sum.gzip + row.gzip }),
  { raw: 0, gzip: 0 },
);

console.log("## Initial load size\n");
console.log("| File | Size | gzip |");
console.log("| --- | ---: | ---: |");
for (const row of rows) {
  console.log(`| \`${row.file}\` | ${kib(row.raw)} | ${kib(row.gzip)} |`);
}
console.log(`| **Total** | **${kib(total.raw)}** | **${kib(total.gzip)}** |`);
