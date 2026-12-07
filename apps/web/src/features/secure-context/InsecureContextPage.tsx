// SPDX-License-Identifier: Apache-2.0
import { useT } from "../../i18n/useT.ts";
import { LanguageSwitch } from "../preferences/PreferenceSwitches.tsx";
import { useApplyPreferences } from "../preferences/useApplyPreferences.ts";
import styles from "./InsecureContextPage.module.css";

/** Shown instead of the app when WebCrypto is unavailable. */
export function InsecureContextPage() {
  useApplyPreferences();
  const t = useT();
  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <p className={styles.app}>{t("app.name")}</p>
        <h1 className={styles.title}>{t("insecure.title")}</h1>
        <p>{t("insecure.body")}</p>
        <p>{t("insecure.fix")}</p>
        <LanguageSwitch />
      </div>
    </main>
  );
}
