// SPDX-License-Identifier: Apache-2.0
import { CaretDownIcon, CaretRightIcon } from "@phosphor-icons/react";
import {
  findingDefinition,
  findingTextsDe,
  findingTextsEn,
  type Finding,
} from "@pki-inspector/core";
import { useState } from "react";
import { Panel } from "../../components/Panel.tsx";
import { EmptyState } from "../../components/StateMessage.tsx";
import { StatusMark } from "../../components/status/StatusMark.tsx";
import { formatMessage } from "../../i18n/i18n.ts";
import { useT } from "../../i18n/useT.ts";
import { usePreferences } from "../../state/preferences.ts";
import { useEngine } from "../../state/engine.ts";
import { localParams, subjectOf } from "../inventory/describe.ts";
import styles from "./FindingsPanel.module.css";

const severityOrder = { error: 0, warning: 1, info: 2 } as const;

/**
 * Findings of the inventory, most severe first. Filters and the link to the
 * selected object follow in S4 (mockup 06).
 */
export function FindingsPanel() {
  const t = useT();
  const locale = usePreferences((state) => state.locale);
  const snapshot = useEngine((state) => state.snapshot);
  const [open, setOpen] = useState<string | null>(null);
  const texts = locale === "de" ? findingTextsDe : findingTextsEn;
  const findings = [...snapshot.findings]
    .map((finding, index) => ({
      finding,
      key: `${finding.code}-${String(index)}`,
    }))
    .sort(
      (a, b) =>
        severityOrder[a.finding.severity] - severityOrder[b.finding.severity],
    );

  const render = (finding: Finding, text: string): string =>
    formatMessage(locale, text, localParams(snapshot, finding, t));

  return (
    <Panel
      area="findings"
      title={t("panel.findings.title")}
      {...(findings.length === 0
        ? {}
        : { detail: t("findings.count", { count: findings.length }) })}
    >
      {findings.length === 0 ? (
        <EmptyState>{t("panel.findings.empty")}</EmptyState>
      ) : (
        <ul className={styles.list}>
          {findings.map(({ finding, key }) => {
            const text = texts[finding.code];
            const expanded = open === key;
            const source = findingDefinition(finding.code).source;
            return (
              <li key={key} className={styles.finding}>
                <button
                  type="button"
                  className={styles.row}
                  aria-expanded={expanded}
                  onClick={() => {
                    setOpen(expanded ? null : key);
                  }}
                >
                  <span className={styles.caret} aria-hidden>
                    {expanded ? (
                      <CaretDownIcon weight="bold" />
                    ) : (
                      <CaretRightIcon weight="bold" />
                    )}
                  </span>
                  <StatusMark state={finding.severity} variant="symbol" />
                  <span className={styles.title}>{text.title}</span>
                  <span className={styles.subject}>
                    {subjectOf(snapshot, finding, t)}
                  </span>
                  <code className={styles.code}>{finding.code}</code>
                </button>
                {expanded && (
                  <div className={styles.body}>
                    <div>
                      <h3 className={styles.heading}>{t("findings.what")}</h3>
                      <p>{render(finding, text.what)}</p>
                    </div>
                    <div>
                      <h3 className={styles.heading}>{t("findings.why")}</h3>
                      <p>{render(finding, text.why)}</p>
                    </div>
                    <div>
                      <h3 className={styles.heading}>{t("findings.fix")}</h3>
                      <p>{render(finding, text.fix)}</p>
                      {source !== undefined && (
                        <p className={styles.source}>
                          {t("findings.source")}:{" "}
                          {[source.document, source.section]
                            .filter(Boolean)
                            .join(", ")}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
