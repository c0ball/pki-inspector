// SPDX-License-Identifier: Apache-2.0
import { useEffect } from "react";
import { I18nProvider } from "react-aria-components";
import { usePreferences } from "../state/preferences.ts";
import { ChainPanel } from "../features/chain/ChainPanel.tsx";
import { DetailsPanel } from "../features/details/DetailsPanel.tsx";
import { FindingsPanel } from "../features/findings/FindingsPanel.tsx";
import { InputPanel } from "../features/input/InputPanel.tsx";
import { usePrecautionarySync } from "../features/algorithms/usePrecautionarySync.ts";
import { useApplyPreferences } from "../features/preferences/useApplyPreferences.ts";
import { useT } from "../i18n/useT.ts";
import { useEngine } from "../state/engine.ts";
import { AppFooter } from "./AppFooter.tsx";
import { AppHeader } from "./AppHeader.tsx";
import { EngineErrorBanner } from "./EngineErrorBanner.tsx";
import { hasComparisonTab } from "../features/comparison/comparisonInfo.ts";
import { useDetailsView } from "../state/detailsView.ts";
import { useSelection } from "../state/selection.ts";
import { Workspace } from "./Workspace.tsx";
import styles from "./App.module.css";

export function App() {
  useApplyPreferences();
  const t = useT();
  const startEngine = useEngine((state) => state.start);

  useEffect(() => {
    startEngine();
  }, [startEngine]);

  usePrecautionarySync();

  const locale = usePreferences((state) => state.locale);
  const snapshot = useEngine((state) => state.snapshot);
  const selected = useSelection((state) => state.selected);
  const tab = useDetailsView((state) => state.tab);
  const comparing =
    tab === "comparison" &&
    selected !== null &&
    hasComparisonTab(snapshot, selected);
  return (
    // React Aria formats dates and announces states in the app's language.
    <I18nProvider locale={locale === "de" ? "de-DE" : "en-GB"}>
      <div className={styles.app}>
        <a className={styles.skipLink} href="#main">
          {t("a11y.skipToContent")}
        </a>
        <AppHeader />
        <main id="main" className={styles.main} tabIndex={-1}>
          <h1 className={styles.visuallyHidden}>{t("app.name")}</h1>
          <Workspace
            banner={<EngineErrorBanner />}
            layout={comparing ? "comparison" : "regular"}
          >
            <InputPanel />
            <ChainPanel />
            <DetailsPanel />
            <FindingsPanel />
          </Workspace>
        </main>
        <AppFooter />
      </div>
    </I18nProvider>
  );
}
