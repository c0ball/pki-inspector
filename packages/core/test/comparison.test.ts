// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "vitest";
import { compareSubjectAltNames } from "../src/analysis/comparison.ts";
import {
  createEngine,
  type Engine,
  type ObjectId,
  type Snapshot,
} from "../src/index.ts";
import { loadCases, readCaseInput } from "./corpus.ts";

const cases = new Map(loadCases().map((entry) => [entry.name, entry]));

async function load(engine: Engine, ...files: readonly string[]) {
  return engine.addInputs(
    files.map((path) => {
      const separator = path.lastIndexOf("/");
      const testCase = cases.get(path.slice(0, separator));
      if (testCase === undefined) {
        throw new Error(`no case for ${path}`);
      }
      const file = path.slice(separator + 1);
      return {
        name: file,
        kind: "file" as const,
        bytes: readCaseInput(testCase, file),
      };
    }),
  );
}

const engineAt = (time = "2027-06-01T00:00:00Z") =>
  createEngine({ crypto: globalThis.crypto, now: () => new Date(time) });

const codes = (snapshot: Snapshot) =>
  snapshot.findings
    .map((finding) => finding.code)
    .filter((code) => code.startsWith("MATCH."))
    .sort();

const idOf = (snapshot: Snapshot, kind: string, cn: string): ObjectId => {
  const object = snapshot.objects.find(
    (entry) =>
      entry.kind === kind &&
      "subject" in entry &&
      entry.subject.display.includes(`CN=${cn}`),
  );
  if (object === undefined) {
    throw new Error(`no ${kind} ${cn}`);
  }
  return object.id;
};

describe("comparison", () => {
  test("SANs compare DNS names without case and keep their kind", () => {
    const result = compareSubjectAltNames(
      [
        { type: "dns", value: "API.Example.test" },
        { type: "ip", value: "10.0.0.1" },
        { type: "dns", value: "gone.example.test" },
      ],
      [
        { type: "dns", value: "api.example.test" },
        { type: "ip", value: "10.0.0.1" },
        { type: "uri", value: "api.example.test" },
      ],
    );
    expect(result.kept.map((name) => name.value)).toEqual([
      "API.Example.test",
      "10.0.0.1",
    ]);
    expect(result.missing.map((name) => name.value)).toEqual([
      "gone.example.test",
    ]);
    expect(result.added).toEqual([{ type: "uri", value: "api.example.test" }]);
  });

  test("the case of mockup 07 names the dropped OU, the missing name and the changed extension", async () => {
    const snapshot = await load(
      engineAt(),
      "broken/csr-mismatch/chain.pem",
      "broken/csr-mismatch/request.csr",
      "broken/csr-mismatch/key.pem",
    );
    const comparison = snapshot.comparisons.find(
      (entry) => entry.kind === "csr-certificate",
    );
    expect(comparison).toMatchObject({
      origin: "same-key",
      sameKey: true,
      subject: "changed",
      subjectChanges: { removed: ["OU=Platform"], added: [] },
    });
    expect(comparison?.subjectAltNames?.missing).toEqual([
      { type: "dns", value: "mismatch.example.net" },
    ]);
    expect(comparison?.extensions).toEqual([
      { oid: "2.5.29.19", status: "kept" },
      { oid: "2.5.29.15", status: "kept" },
      { oid: "2.5.29.37", status: "changed" },
    ]);
    const keyComparisons = snapshot.comparisons.filter(
      (entry) => entry.kind === "key-object",
    );
    expect(keyComparisons.map((entry) => entry.right).sort()).toEqual(
      [comparison?.left, comparison?.right].sort(),
    );
    const sanMissing = snapshot.findings.find(
      (finding) => finding.code === "MATCH.SAN_MISSING",
    );
    expect(sanMissing?.params).toEqual({
      nameType: "dns",
      value: "mismatch.example.net",
    });
  });

  test("a CSR without partner is paired by hand until one of the two leaves", async () => {
    const engine = engineAt();
    let snapshot = await load(
      engine,
      "broken/csr-key-differs/chain.pem",
      "broken/csr-key-differs/request.csr",
      "algorithms/rsa-2048/chain.pem",
    );
    // Two leaves without partner: no automatic pair.
    expect(codes(snapshot)).toEqual([]);
    const csr = idOf(snapshot, "csr", "key-differs.example.test");
    const leaf = idOf(snapshot, "certificate", "key-differs.example.test");
    snapshot = await engine.setPairing(csr, leaf);
    expect(codes(snapshot)).toEqual(["MATCH.CSR_KEY_DIFFERS"]);
    expect(snapshot.comparisons[0]).toMatchObject({
      origin: "manual",
      sameKey: false,
    });
    snapshot = await engine.setPairing(csr, null);
    expect(codes(snapshot)).toEqual([]);
    snapshot = await engine.setPairing(csr, leaf);
    const input = snapshot.inputs.find((entry) => entry.name === "chain.pem");
    if (input === undefined) {
      throw new Error("no chain input");
    }
    snapshot = await engine.removeInput(input.id);
    // The pairing is gone; CSR and the remaining leaf now pair by rule (b).
    expect(snapshot.comparisons.map((entry) => entry.origin)).toEqual([
      "single-pair",
    ]);
  });

  test("exactly one CSR and one leaf without partner are paired", async () => {
    const snapshot = await load(
      engineAt(),
      "broken/csr-key-differs/chain.pem",
      "broken/csr-key-differs/request.csr",
    );
    expect(snapshot.comparisons).toHaveLength(1);
    expect(snapshot.comparisons[0]?.origin).toBe("single-pair");
    expect(codes(snapshot)).toEqual(["MATCH.CSR_KEY_DIFFERS"]);
  });

  test("a CSR with the key of two certificates is compared with both", async () => {
    const snapshot = await load(
      engineAt(),
      "algorithms/ec-p256/chain.pem",
      "algorithms/ec-p256/leaf.csr",
      "formats/mixed-blocks/mixed.pem",
    );
    const csr = idOf(snapshot, "csr", "ec-p256.algorithms.example.test");
    const partners = snapshot.comparisons
      .filter((entry) => entry.kind === "csr-certificate" && entry.left === csr)
      .map((entry) => entry.right);
    expect(partners).toHaveLength(2);
  });

  test("keys without a public key cannot be compared, others without partner are unmatched", async () => {
    const encrypted = await load(
      engineAt(),
      "formats/encrypted-keys/encrypted.pem",
    );
    expect(
      encrypted.findings
        .filter((finding) => finding.code === "MATCH.KEY_CHECK_UNAVAILABLE")
        .map((finding) => finding.params),
    ).toEqual([{ reason: "encrypted" }]);
    const unmatched = await load(engineAt(), "broken/key-unmatched/key.pem");
    expect(codes(unmatched)).toEqual(["MATCH.KEY_UNMATCHED"]);
  });
});
