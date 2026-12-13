// SPDX-License-Identifier: Apache-2.0
import { useEffect } from "react";
import { useEngine } from "../../state/engine.ts";
import { usePreferences } from "../../state/preferences.ts";

/**
 * Brings the stored choice of the precautionary checks to the worker, also
 * after the worker was replaced (S-09-7). Not while an engine error shows,
 * so a failing worker is not asked again and again.
 */
export function usePrecautionarySync(): void {
  const precautionary = usePreferences((state) => state.precautionary);
  const enginePrecautionary = useEngine(
    (state) => state.snapshot.precautionary,
  );
  const engineError = useEngine((state) => state.error);
  const setEnginePrecautionary = useEngine((state) => state.setPrecautionary);
  useEffect(() => {
    if (engineError === null && precautionary !== enginePrecautionary) {
      void setEnginePrecautionary(precautionary);
    }
  }, [precautionary, enginePrecautionary, engineError, setEnginePrecautionary]);
}
