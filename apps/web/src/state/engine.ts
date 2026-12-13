// SPDX-License-Identifier: Apache-2.0
import {
  emptySnapshot,
  type CsrExtraction,
  type InputId,
  type ObjectId,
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
  /** A fixed check time (ISO 8601) or `null` for "now" (S-03-6). */
  readonly fixedTime: string | null;
  readonly setValidationTime: (time: string | null) => Promise<void>;
  /** Precautionary algorithm checks on or off (S-09-7). */
  readonly setPrecautionary: (on: boolean) => Promise<void>;
  /** Compares a CSR with a certificate by hand (S-06-2 c). */
  readonly setPairing: (
    csr: ObjectId,
    certificate: ObjectId | null,
  ) => Promise<void>;
  /** A CSR or OpenSSL configuration for a certificate (S-07-7). */
  readonly extractCsr: (certificate: ObjectId) => Promise<CsrExtraction>;
  readonly dismissError: () => void;
}

let client: WorkerClient | null = null;

/**
 * Component tests and the design gallery's live screens: replaces the worker
 * client and empties the state. `start` keeps a client installed this way.
 */
export function replaceClient(next: WorkerClient): void {
  client?.dispose();
  client = next;
  useEngine.setState({
    snapshot: emptySnapshot(new Date()),
    busy: false,
    error: null,
    pastes: 0,
    fixedTime: null,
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
        fixedTime: null,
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
    fixedTime: null,
    setValidationTime: async (time) => {
      await run((worker) => worker.setValidationTime(time));
      set({ fixedTime: time });
    },
    setPrecautionary: (on) => run((worker) => worker.setPrecautionary(on)),
    setPairing: (csr, certificate) =>
      run((worker) => worker.setPairing(csr, certificate)),
    extractCsr: (certificate) => {
      if (client === null) {
        return Promise.reject(new Error("Engine not started"));
      }
      // The snapshot stays; a failure only affects this dialog.
      return client.extractCsr(certificate);
    },
    dismissError: () => {
      set({ error: null });
    },
  };
});
