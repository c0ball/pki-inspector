// SPDX-License-Identifier: Apache-2.0
import { useEffect } from "react";
import { EmptyState, Panel } from "../components/Panel.tsx";
import { AboutDialog } from "../features/about/AboutDialog.tsx";
import {
  LanguageSwitch,
  ThemeSwitch,
} from "../features/preferences/PreferenceSwitches.tsx";
import { useApplyPreferences } from "../features/preferences/useApplyPreferences.ts";
import { useT } from "../i18n/useT.ts";
import { useEngine } from "../state/engine.ts";
import { EngineErrorBanner } from "./EngineErrorBanner.tsx";
import styles from "./App.module.css";

export function App() {
  useApplyPreferences();
  const t = useT();
  const startEngine = useEngine((state) => state.start);

  useEffect(() => {
    startEngine();
  }, [startEngine]);

  return (
    <div className={styles.app}>
      <a className={styles.skipLink} href="#main">
        {t("a11y.skipToContent")}
      </a>
      <header className={styles.header}>
        <div className={styles.brand}>
          <p className={styles.wordmark}>{t("app.name")}</p>
          <p className={styles.tagline}>{t("app.tagline")}</p>
        </div>
        <div className={styles.toolbar}>
          <LanguageSwitch />
          <ThemeSwitch />
          <AboutDialog />
        </div>
      </header>
      <main id="main" className={styles.main} tabIndex={-1}>
        <h1 className={styles.visuallyHidden}>{t("app.name")}</h1>
        <EngineErrorBanner />
        <div className={styles.layout}>
          <Panel area="input" title={t("panel.input.title")}>
            <EmptyState>{t("panel.input.empty")}</EmptyState>
          </Panel>
          <Panel area="graph" title={t("panel.graph.title")}>
            <EmptyState>{t("panel.graph.empty")}</EmptyState>
          </Panel>
          <Panel area="details" title={t("panel.details.title")}>
            <EmptyState>{t("panel.details.empty")}</EmptyState>
          </Panel>
          <Panel area="findings" title={t("panel.findings.title")}>
            <EmptyState>{t("panel.findings.empty")}</EmptyState>
          </Panel>
        </div>
      </main>
    </div>
  );
}
