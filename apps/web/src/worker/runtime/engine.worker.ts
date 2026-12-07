// SPDX-License-Identifier: Apache-2.0
import {
  createEngine,
  type NewInput,
  type Snapshot,
} from "@pki-inspector/core";
import type { Command, InputPayload, WorkerMessage } from "../protocol.ts";

/**
 * Entry point of the analysis worker. Everything that touches foreign bytes
 * runs here; the key vault will live here as well and never leaves (E2).
 */
declare const self: DedicatedWorkerGlobalScope;

const engine = createEngine({ crypto: self.crypto });

async function toNewInput(payload: InputPayload): Promise<NewInput> {
  if (payload.kind === "file") {
    return {
      name: payload.file.name,
      kind: "file",
      bytes: new Uint8Array(await payload.file.arrayBuffer()),
    };
  }
  return {
    name: payload.name,
    kind: "paste",
    bytes: new TextEncoder().encode(payload.text),
  };
}

async function run(command: Command): Promise<Snapshot> {
  switch (command.type) {
    case "addInputs":
      return engine.addInputs(
        await Promise.all(command.inputs.map(toNewInput)),
      );
    case "removeInput":
      return engine.removeInput(command.inputId);
    case "clear":
      return engine.clear();
    case "setValidationTime":
      return engine.setValidationTime(command.time);
    case "setPairing":
      return engine.setPairing(command.csr, command.certificate);
    case "debugHang":
      if (import.meta.env.MODE === "test") {
        // Blocks the worker so the client's timeout can be tested.
        for (;;) {
          // busy wait on purpose
        }
      }
      throw new Error("debugHang is only available in test builds");
  }
}

function post(message: WorkerMessage): void {
  self.postMessage(message);
}

self.addEventListener("message", (event: MessageEvent<Command>) => {
  const command = event.data;
  run(command).then(
    (snapshot) => {
      post({ id: command.id, type: "snapshot", snapshot });
    },
    (error: unknown) => {
      post({
        id: command.id,
        type: "fatal",
        message: error instanceof Error ? error.message : String(error),
      });
    },
  );
});
