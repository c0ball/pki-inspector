// SPDX-License-Identifier: Apache-2.0
import { Button } from "react-aria-components";
import controls from "../components/controls.module.css";
import { Notice } from "../components/Notice.tsx";
import { useT } from "../i18n/useT.ts";
import { useEngine } from "../state/engine.ts";

/** Explains a worker timeout or crash; the inventory was cleared in both cases. */
export function EngineErrorBanner() {
  const t = useT();
  const error = useEngine((state) => state.error);
  const dismiss = useEngine((state) => state.dismissError);
  if (error === null) {
    return null;
  }
  const text =
    error.kind === "timeout"
      ? t("engine.timeout", {
          names: error.inputNames
            .map((name) => t("engine.quotedName", { name }))
            .join(", "),
          seconds: error.seconds,
        })
      : t("engine.crashed");
  return (
    <Notice
      state="error"
      role="alert"
      title={text}
      action={
        <Button className={controls.button} onPress={dismiss}>
          {t("engine.dismiss")}
        </Button>
      }
    />
  );
}
