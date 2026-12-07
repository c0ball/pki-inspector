// SPDX-License-Identifier: Apache-2.0
import { Signet } from "../components/brand/Signet.tsx";
import { AboutDialog } from "../features/about/AboutDialog.tsx";
import {
  LanguageSwitch,
  ThemeSwitch,
} from "../features/preferences/PreferenceSwitches.tsx";
import { useT } from "../i18n/useT.ts";
import styles from "./AppHeader.module.css";

/** Word mark with signet (S-01b-16), language, theme and the about dialog. */
export function AppHeader() {
  const t = useT();
  return (
    <header className={styles.header}>
      <p className={styles.brand}>
        <Signet />
        <span className={styles.wordmark}>{t("app.name")}</span>
      </p>
      <div className={styles.tools}>
        <LanguageSwitch />
        <ThemeSwitch />
        <AboutDialog />
      </div>
    </header>
  );
}
