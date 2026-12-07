// SPDX-License-Identifier: Apache-2.0
import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("hashchange", onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
  };
}

/** Current gallery page from the URL hash, e.g. `#/screens/reference`. */
export function useRoute(): string {
  return useSyncExternalStore(subscribe, () =>
    window.location.hash.replace(/^#\/?/u, ""),
  );
}
