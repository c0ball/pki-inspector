// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { createEngine } from "../src/engine.ts";
import { corpusRoot } from "./corpus.ts";

// S-04-15: 50 certificates in under 1 s, signatures included; three times
// that in CI so slow runners do not fail at random.
const budget = process.env.CI === undefined ? 1000 : 3000;

test(`perf/: 50 certificates analysed in under ${String(budget)} ms`, async () => {
  const bytes = new Uint8Array(
    readFileSync(join(corpusRoot, "perf/fifty-certificates/bundle.pem")),
  );
  const engine = createEngine({
    crypto: globalThis.crypto,
    now: () => new Date("2027-06-01T00:00:00Z"),
  });
  const start = performance.now();
  const snapshot = await engine.addInputs([
    { name: "bundle.pem", kind: "file", bytes },
  ]);
  const elapsed = performance.now() - start;
  expect(snapshot.objects).toHaveLength(50);
  expect(snapshot.graph.paths).toHaveLength(35);
  console.log(`perf/: ${elapsed.toFixed(0)} ms`);
  expect(elapsed).toBeLessThan(budget);
});
