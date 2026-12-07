// SPDX-License-Identifier: Apache-2.0
import { Button } from "react-aria-components";
import { useT } from "../i18n/useT.ts";
import { useEngine } from "../state/engine.ts";
import controls from "../components/controls.module.css";
import styles from "./App.module.css";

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
    <div className={styles.banner} role="alert">
      <span aria-hidden="true" className={styles.bannerIcon}>
        ⚠
      </span>
      <p className={styles.bannerText}>{text}</p>
      <Button className={controls.button} onPress={dismiss}>
        {t("engine.dismiss")}
      </Button>
    </div>
  );
}
