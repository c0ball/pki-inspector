// SPDX-License-Identifier: Apache-2.0
import { createEngine, type NewInput } from "@pki-inspector/core";
import { useClientForTests } from "./state/engine.ts";
import { usePreferences } from "./state/preferences.ts";
import type { WorkerClient } from "./worker/client.ts";
import type { InputPayload } from "./worker/protocol.ts";

/** Resets stored and in-memory preferences between component tests. */
export function resetPreferences(locale: "de" | "en" = "en"): void {
  localStorage.clear();
  usePreferences.setState({ theme: "system", locale, precautionary: false });
  delete document.documentElement.dataset.theme;
}

/**
 * Runs the real core engine in the test page instead of a worker, so
 * component tests see real detection results. Returns the inputs it got.
 */
export function useInMemoryEngine(): { readonly received: InputPayload[] } {
  const engine = createEngine({ crypto: globalThis.crypto });
  const received: InputPayload[] = [];
  const toInput = async (payload: InputPayload): Promise<NewInput> =>
    payload.kind === "file"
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
  const client: WorkerClient = {
    async addInputs(inputs) {
      received.push(...inputs);
      return engine.addInputs(await Promise.all(inputs.map(toInput)));
    },
    removeInput: (id) => engine.removeInput(id),
    clear: () => Promise.resolve(engine.clear()),
    setValidationTime: (time) => engine.setValidationTime(time),
    setPrecautionary: (on) => engine.setPrecautionary(on),
    setPairing: (csr, certificate) => engine.setPairing(csr, certificate),
    extractCsr: (certificate) => engine.extractCsr(certificate),
    debugHang: () => Promise.reject(new Error("not available")),
    dispose: () => undefined,
  };
  useClientForTests(client);
  return { received };
}
