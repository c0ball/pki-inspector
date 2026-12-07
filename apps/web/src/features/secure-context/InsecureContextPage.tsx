// SPDX-License-Identifier: Apache-2.0
import { LockSimpleOpenIcon } from "@phosphor-icons/react";
import { Signet } from "../../components/brand/Signet.tsx";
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
      <div className={styles.content}>
        <p className={styles.brand}>
          <Signet />
          <span>{t("app.name")}</span>
        </p>
        <LockSimpleOpenIcon className={styles.icon} aria-hidden />
        <h1 className={styles.title}>{t("insecure.title")}</h1>
        <p>{t("insecure.body")}</p>
        <p className={styles.fix}>{t("insecure.fix")}</p>
        <div className={styles.switch}>
          <LanguageSwitch />
        </div>
      </div>
    </main>
  );
}
