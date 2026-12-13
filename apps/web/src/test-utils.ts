// SPDX-License-Identifier: Apache-2.0
import { replaceClient } from "./state/engine.ts";
import { usePreferences } from "./state/preferences.ts";
import { createInMemoryClient } from "./worker/inMemoryClient.ts";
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
  const received: InputPayload[] = [];
  replaceClient(
    createInMemoryClient((inputs) => {
      received.push(...inputs);
    }),
  );
  return { received };
}
