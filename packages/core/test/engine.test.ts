// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "vitest";
import { createEngine, emptySnapshot } from "../src/index.ts";

const fixedNow = new Date("2027-01-01T00:00:00Z");
const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

function newEngine() {
  return createEngine({ crypto: globalThis.crypto, now: () => fixedNow });
}

describe("engine", () => {
  test("starts with an empty snapshot", () => {
    const snapshot = newEngine().snapshot();
    expect({ ...snapshot, revision: 0 }).toEqual(emptySnapshot(fixedNow));
  });

  test("records inputs and increments the revision on every change", async () => {
    const engine = newEngine();
    const first = await engine.addInputs([
      { name: "bundle.pem", kind: "file", bytes: bytes("abc") },
      { name: "Paste 1", kind: "paste", bytes: bytes("hello") },
    ]);
    expect(first.revision).toBe(1);
    expect(
      first.inputs.map(({ name, kind, byteLength }) => ({
        name,
        kind,
        byteLength,
      })),
    ).toEqual([
      { name: "bundle.pem", kind: "file", byteLength: 3 },
      { name: "Paste 1", kind: "paste", byteLength: 5 },
    ]);
    expect(new Set(first.inputs.map((input) => input.id)).size).toBe(2);

    const [firstInput] = first.inputs;
    if (firstInput === undefined) {
      throw new Error("expected an input");
    }
    const second = await engine.removeInput(firstInput.id);
    expect(second.revision).toBe(2);
    expect(second.inputs.map((input) => input.name)).toEqual(["Paste 1"]);

    const cleared = engine.clear();
    expect(cleared.inputs).toEqual([]);
    expect(engine.snapshot()).toBe(cleared);
  });

  test("uses the explicit validation time and returns to the clock on null", async () => {
    const engine = newEngine();
    const explicit = await engine.setValidationTime(
      "2030-06-01T12:00:00+02:00",
    );
    expect(explicit.validationTime).toBe("2030-06-01T10:00:00.000Z");
    const reset = await engine.setValidationTime(null);
    expect(reset.validationTime).toBe(fixedNow.toISOString());
  });

  test("rejects an invalid validation time", async () => {
    await expect(newEngine().setValidationTime("not a date")).rejects.toThrow(
      RangeError,
    );
  });

  test("snapshots survive a structured clone unchanged", async () => {
    const engine = newEngine();
    const snapshot = await engine.addInputs([
      { name: "a", kind: "file", bytes: bytes("x") },
    ]);
    expect(structuredClone(snapshot)).toEqual(snapshot);
  });
});
