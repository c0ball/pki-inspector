// SPDX-License-Identifier: Apache-2.0
import { afterEach, describe, expect, test } from "vitest";
import {
  createWorkerClient,
  WorkerTimeoutError,
  type WorkerClient,
} from "./client.ts";

let client: WorkerClient | undefined;

afterEach(() => {
  client?.dispose();
  client = undefined;
});

describe("worker client (real worker)", () => {
  test("hands files and pasted text to the worker and receives snapshots", async () => {
    client = createWorkerClient();
    const file = new File(["-----BEGIN CERTIFICATE-----"], "bundle.pem");
    const snapshot = await client.addInputs([
      { kind: "file", file },
      { kind: "paste", name: "Paste 1", text: "hello" },
    ]);
    expect(
      snapshot.inputs.map(({ name, kind, byteLength }) => ({
        name,
        kind,
        byteLength,
      })),
    ).toEqual([
      { name: "bundle.pem", kind: "file", byteLength: 27 },
      { name: "Paste 1", kind: "paste", byteLength: 5 },
    ]);

    const cleared = await client.clear();
    expect(cleared.inputs).toEqual([]);
  });

  test("replaces a hanging worker after the timeout and starts with an empty inventory", async () => {
    client = createWorkerClient({ timeoutMs: 500 });
    await client.addInputs([{ kind: "paste", name: "Before", text: "x" }]);

    await expect(client.debugHang()).rejects.toBeInstanceOf(WorkerTimeoutError);

    const after = await client.addInputs([
      { kind: "paste", name: "After", text: "y" },
    ]);
    expect(after.inputs.map((input) => input.name)).toEqual(["After"]);
    expect(after.revision).toBe(1);
  });

  test("names the inputs of a timed-out command", async () => {
    let created = 0;
    client = createWorkerClient({
      timeoutMs: 200,
      // A worker that never answers stands in for a parser that hangs on an input.
      createWorker: () => {
        created += 1;
        return new Worker(
          URL.createObjectURL(new Blob([""], { type: "text/javascript" })),
        );
      },
    });
    const error = await client
      .addInputs([{ kind: "file", file: new File(["x"], "evil.der") }])
      .catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(WorkerTimeoutError);
    expect((error as WorkerTimeoutError).inputNames).toEqual(["evil.der"]);
    expect(created).toBe(2);
  });
});
