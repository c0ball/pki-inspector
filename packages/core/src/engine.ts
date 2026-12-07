// SPDX-License-Identifier: Apache-2.0
import type { CryptoBackend } from "./crypto/types.ts";
import type { InputId } from "./model/ids.ts";
import type { InputInfo, NewInput } from "./model/inputs.ts";
import { emptySnapshot, type Snapshot } from "./model/snapshot.ts";

export interface EngineOptions {
  readonly crypto: CryptoBackend;
  /** Clock used when no explicit validation time is set. */
  readonly now?: () => Date;
}

/**
 * The inventory and its analysis. Every change recomputes the complete
 * snapshot; with the inventory sizes the app targets this is cheaper and
 * safer than incremental updates.
 */
export interface Engine {
  addInputs(inputs: readonly NewInput[]): Promise<Snapshot>;
  removeInput(id: InputId): Promise<Snapshot>;
  clear(): Snapshot;
  /** `null` returns to "now". */
  setValidationTime(time: string | null): Promise<Snapshot>;
  snapshot(): Snapshot;
}

interface StoredInput {
  readonly info: InputInfo;
  readonly bytes: Uint8Array;
}

export function createEngine(options: EngineOptions): Engine {
  const now = options.now ?? (() => new Date());
  const inputs = new Map<InputId, StoredInput>();
  let validationTime: string | null = null;
  let nextInputNumber = 1;
  let current = emptySnapshot(now());

  function recompute(): Snapshot {
    const time = validationTime ?? now().toISOString();
    // Detection, parsing and analysis arrive in sprints 2 to 4. Until then an
    // input is recorded as it is, without fragments or objects.
    current = {
      ...emptySnapshot(new Date(time)),
      revision: current.revision + 1,
      inputs: [...inputs.values()].map((stored) => stored.info),
    };
    return current;
  }

  return {
    addInputs(newInputs) {
      for (const input of newInputs) {
        const id = `input-${String(nextInputNumber)}` as InputId;
        nextInputNumber += 1;
        inputs.set(id, {
          info: {
            id,
            name: input.name,
            kind: input.kind,
            byteLength: input.bytes.byteLength,
            container: "unknown",
            fragments: [],
          },
          bytes: input.bytes,
        });
      }
      return Promise.resolve(recompute());
    },

    removeInput(id) {
      inputs.delete(id);
      return Promise.resolve(recompute());
    },

    clear() {
      inputs.clear();
      return recompute();
    },

    setValidationTime(time) {
      if (time !== null && Number.isNaN(Date.parse(time))) {
        return Promise.reject(
          new RangeError(`Invalid validation time: ${time}`),
        );
      }
      validationTime = time === null ? null : new Date(time).toISOString();
      return Promise.resolve(recompute());
    },

    snapshot() {
      return current;
    },
  };
}
