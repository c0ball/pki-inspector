// SPDX-License-Identifier: Apache-2.0
import type { InputId, ObjectId, Snapshot } from "@pki-inspector/core";
import type {
  Command,
  CommandWithoutId,
  InputPayload,
  WorkerMessage,
} from "./protocol.ts";

export const DEFAULT_TIMEOUT_MS = 10_000;

/** A command did not finish in time; the worker was replaced and its inventory is gone. */
export class WorkerTimeoutError extends Error {
  readonly inputNames: readonly string[];
  readonly timeoutMs: number;

  constructor(inputNames: readonly string[], timeoutMs: number) {
    super(`Worker command timed out after ${String(timeoutMs)} ms`);
    this.name = "WorkerTimeoutError";
    this.inputNames = inputNames;
    this.timeoutMs = timeoutMs;
  }
}

/** The worker failed (uncaught error or fatal message); it was replaced. */
export class WorkerFailedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WorkerFailedError";
  }
}

export interface WorkerClient {
  addInputs(inputs: readonly InputPayload[]): Promise<Snapshot>;
  removeInput(inputId: InputId): Promise<Snapshot>;
  clear(): Promise<Snapshot>;
  setValidationTime(time: string | null): Promise<Snapshot>;
  /** Compares a CSR with a certificate by hand; `null` removes it (S-06-2). */
  setPairing(csr: ObjectId, certificate: ObjectId | null): Promise<Snapshot>;
  /** Test builds only. */
  debugHang(): Promise<Snapshot>;
  dispose(): void;
}

export interface WorkerClientOptions {
  readonly timeoutMs?: number;
  readonly createWorker?: () => Worker;
}

function createEngineWorker(): Worker {
  return new Worker(new URL("./runtime/engine.worker.ts", import.meta.url), {
    type: "module",
    name: "pki-inspector-engine",
  });
}

function inputNames(command: CommandWithoutId): string[] {
  if (command.type !== "addInputs") {
    return [];
  }
  return command.inputs.map((input) =>
    input.kind === "file" ? input.file.name : input.name,
  );
}

/**
 * Talks to the analysis worker. Commands run one after another, so a timeout
 * can always be attributed to the command (and inputs) that caused it. On a
 * timeout or crash the worker is terminated and replaced by a fresh one with
 * an empty inventory (S-01-12).
 */
export function createWorkerClient(
  options: WorkerClientOptions = {},
): WorkerClient {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const create = options.createWorker ?? createEngineWorker;
  let worker = create();
  let nextId = 1;
  let queue: Promise<unknown> = Promise.resolve();

  function restart(): void {
    worker.terminate();
    worker = create();
  }

  function execute(command: CommandWithoutId): Promise<Snapshot> {
    const id = nextId;
    nextId += 1;
    return new Promise<Snapshot>((resolve, reject) => {
      const current = worker;
      const timer = setTimeout(() => {
        cleanup();
        restart();
        reject(new WorkerTimeoutError(inputNames(command), timeoutMs));
      }, timeoutMs);
      const cleanup = (): void => {
        clearTimeout(timer);
        current.removeEventListener("message", onMessage);
        current.removeEventListener("error", onError);
      };
      const onMessage = (event: MessageEvent<WorkerMessage>): void => {
        const message = event.data;
        if (message.type === "progress" || message.id !== id) {
          return;
        }
        cleanup();
        if (message.type === "snapshot") {
          resolve(message.snapshot);
        } else {
          restart();
          reject(new WorkerFailedError(message.message));
        }
      };
      const onError = (event: ErrorEvent): void => {
        cleanup();
        restart();
        reject(new WorkerFailedError(event.message || "Worker error"));
      };
      current.addEventListener("message", onMessage);
      current.addEventListener("error", onError);
      current.postMessage({ ...command, id } satisfies Command);
    });
  }

  function enqueue(command: CommandWithoutId): Promise<Snapshot> {
    const result = queue.then(() => execute(command));
    queue = result.catch(() => undefined);
    return result;
  }

  return {
    addInputs: (inputs) => enqueue({ type: "addInputs", inputs }),
    removeInput: (inputId) => enqueue({ type: "removeInput", inputId }),
    clear: () => enqueue({ type: "clear" }),
    setValidationTime: (time) => enqueue({ type: "setValidationTime", time }),
    setPairing: (csr, certificate) =>
      enqueue({ type: "setPairing", csr, certificate }),
    debugHang: () => enqueue({ type: "debugHang" }),
    dispose: () => {
      worker.terminate();
    },
  };
}
