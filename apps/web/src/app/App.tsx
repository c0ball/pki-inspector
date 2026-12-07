// SPDX-License-Identifier: Apache-2.0
import { useEffect } from "react";
import { Panel } from "../components/Panel.tsx";
import { EmptyState } from "../components/StateMessage.tsx";
import { FindingsPanel } from "../features/findings/FindingsPanel.tsx";
import { InputPanel } from "../features/input/InputPanel.tsx";
import { useApplyPreferences } from "../features/preferences/useApplyPreferences.ts";
import { useT } from "../i18n/useT.ts";
import { useEngine } from "../state/engine.ts";
import { AppHeader } from "./AppHeader.tsx";
import { EngineErrorBanner } from "./EngineErrorBanner.tsx";
import { Workspace } from "./Workspace.tsx";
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
      <AppHeader />
      <main id="main" className={styles.main} tabIndex={-1}>
        <h1 className={styles.visuallyHidden}>{t("app.name")}</h1>
        <Workspace banner={<EngineErrorBanner />}>
          <InputPanel />
          <Panel area="graph" title={t("panel.graph.title")}>
            <EmptyState>{t("panel.graph.empty")}</EmptyState>
          </Panel>
          <Panel area="details" title={t("panel.details.title")}>
            <EmptyState>{t("panel.details.empty")}</EmptyState>
          </Panel>
          <FindingsPanel />
        </Workspace>
      </main>
    </div>
  );
}
