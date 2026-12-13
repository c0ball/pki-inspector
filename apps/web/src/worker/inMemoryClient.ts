// SPDX-License-Identifier: Apache-2.0
import { createEngine, type NewInput } from "@pki-inspector/core";
import type { WorkerClient } from "./client.ts";
import type { InputPayload } from "./protocol.ts";

async function toInput(payload: InputPayload): Promise<NewInput> {
  return payload.kind === "file"
    ? {
        name: payload.file.name,
        kind: "file",
        bytes: new Uint8Array(await payload.file.arrayBuffer()),
      }
    : {
        name: payload.name,
        kind: "paste",
        bytes: new TextEncoder().encode(payload.text),
      };
}

/**
 * Runs the real core engine on the page instead of in the analysis worker,
 * for component tests and the live screens of the design gallery. The app
 * never uses it: there, private keys stay in the worker.
 *
 * Like the worker client, it runs commands one after another. Like a
 * terminated worker, once disposed it never answers commands still pending,
 * so a late answer cannot overwrite a newer state.
 */
export function createInMemoryClient(
  onInputs?: (inputs: readonly InputPayload[]) => void,
): WorkerClient {
  const engine = createEngine({ crypto: globalThis.crypto });
  let disposed = false;
  let queue: Promise<unknown> = Promise.resolve();
  const never = <T>(): Promise<T> => new Promise<T>(() => undefined);
  const enqueue = <T>(work: () => Promise<T>): Promise<T> => {
    const result = queue.then(work);
    queue = result.catch(() => undefined);
    return result.then(
      (value) => (disposed ? never<T>() : value),
      (error: unknown) => {
        if (disposed) {
          return never<T>();
        }
        throw error;
      },
    );
  };
  return {
    addInputs(inputs) {
      onInputs?.(inputs);
      return enqueue(async () =>
        engine.addInputs(await Promise.all(inputs.map(toInput))),
      );
    },
    removeInput: (id) => enqueue(() => engine.removeInput(id)),
    clear: () => enqueue(() => Promise.resolve(engine.clear())),
    setValidationTime: (time) => enqueue(() => engine.setValidationTime(time)),
    setPrecautionary: (on) => enqueue(() => engine.setPrecautionary(on)),
    setPairing: (csr, certificate) =>
      enqueue(() => engine.setPairing(csr, certificate)),
    extractCsr: (certificate) => enqueue(() => engine.extractCsr(certificate)),
    debugHang: () => Promise.reject(new Error("not available")),
    dispose: () => {
      disposed = true;
    },
  };
}
