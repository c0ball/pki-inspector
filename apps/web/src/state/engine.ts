// SPDX-License-Identifier: Apache-2.0
import {
  emptySnapshot,
  type InputId,
  type Snapshot,
} from "@pki-inspector/core";
import { create } from "zustand";
import {
  createWorkerClient,
  WorkerTimeoutError,
  type WorkerClient,
} from "../worker/client.ts";
import type { InputPayload } from "../worker/protocol.ts";

export type EngineError =
  | {
      readonly kind: "timeout";
      readonly inputNames: readonly string[];
      readonly seconds: number;
    }
  | { readonly kind: "crashed" };

interface EngineState {
  readonly snapshot: Snapshot;
  readonly busy: boolean;
  readonly error: EngineError | null;
  readonly start: (createClient?: () => WorkerClient) => void;
  readonly addInputs: (inputs: readonly InputPayload[]) => Promise<void>;
  readonly removeInput: (id: InputId) => Promise<void>;
  /** Number of texts pasted so far, for their names (S-02-18). */
  readonly pastes: number;
  readonly nextPasteNumber: () => number;
  readonly clear: () => Promise<void>;
  readonly dismissError: () => void;
}

let client: WorkerClient | null = null;

/** Component tests only: replaces the worker client and empties the state. */
export function useClientForTests(next: WorkerClient): void {
  client?.dispose();
  client = next;
  useEngine.setState({
    snapshot: emptySnapshot(new Date()),
    busy: false,
    error: null,
    pastes: 0,
  });
}

/** Snapshot of the inventory and the connection to the analysis worker. */
export const useEngine = create<EngineState>()((set) => {
  async function run(action: (worker: WorkerClient) => Promise<Snapshot>) {
    if (client === null) {
      throw new Error("Engine not started");
    }
    set({ busy: true });
    try {
      set({ snapshot: await action(client), error: null });
    } catch (error) {
      // The worker was replaced, so the inventory is empty now.
      set({
        snapshot: emptySnapshot(new Date()),
        error:
          error instanceof WorkerTimeoutError
            ? {
                kind: "timeout",
                inputNames: error.inputNames,
                seconds: Math.round(error.timeoutMs / 1000),
              }
            : { kind: "crashed" },
      });
    } finally {
      set({ busy: false });
    }
  }

  return {
    snapshot: emptySnapshot(new Date()),
    busy: false,
    error: null,
    start: (createClient = createWorkerClient) => {
      client ??= createClient();
    },
    addInputs: (inputs) => run((worker) => worker.addInputs(inputs)),
    removeInput: (id) => run((worker) => worker.removeInput(id)),
    pastes: 0,
    nextPasteNumber: () => {
      let number = 0;
      set((state) => {
        number = state.pastes + 1;
        return { pastes: number };
      });
      return number;
    },
    clear: () => run((worker) => worker.clear()),
    dismissError: () => {
      set({ error: null });
    },
  };
});
