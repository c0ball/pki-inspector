// SPDX-License-Identifier: Apache-2.0
import {
  ArrowSquareOutIcon,
  CaretDownIcon,
  CaretRightIcon,
} from "@phosphor-icons/react";
import {
  findingDefinition,
  findingTextsDe,
  findingTextsEn,
  sourceParts,
  type Finding,
  type FindingSource,
  type Severity,
} from "@pki-inspector/core";
import { useState } from "react";
import { Panel } from "../../components/Panel.tsx";
import { SegmentedControl } from "../../components/SegmentedControl.tsx";
import { EmptyState } from "../../components/StateMessage.tsx";
import { StatusMark } from "../../components/status/StatusMark.tsx";
import { formatMessage } from "../../i18n/i18n.ts";
import { useT } from "../../i18n/useT.ts";
import { usePreferences } from "../../state/preferences.ts";
import { useEngine } from "../../state/engine.ts";
import { formatDateTime } from "../../components/format/date.ts";
import { useSelection } from "../../state/selection.ts";
import {
  localParams,
  objectOfFinding,
  subjectOf,
} from "../inventory/describe.ts";
import styles from "./FindingsPanel.module.css";

/**
 * The source of a finding with links to look it up (V-07-2, S-07-6). A link
 * opens a new tab; the app itself makes no request.
 */
function SourceLinks({ source }: { readonly source: FindingSource }) {
  const t = useT();
  return (
    <>
      {sourceParts(source).map((part, index) =>
        part.kind === "text" ? (
          <span key={index}>{part.text}</span>
        ) : (
          <a
            key={index}
            className={styles.sourceLink}
            href={part.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={
              part.section === undefined
                ? t("findings.documentLink", { document: part.document })
                : t("findings.sectionLink", {
                    document: part.document,
                    section: part.section,
                  })
            }
          >
            {part.text}
            <ArrowSquareOutIcon aria-hidden className={styles.external} />
          </a>
        ),
      )}
    </>
  );
}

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
  const [filter, setFilter] = useState<"all" | Severity>("all");
  const selected = useSelection((state) => state.selected);
  const select = useSelection((state) => state.select);
  const texts = locale === "de" ? findingTextsDe : findingTextsEn;
  const all = [...snapshot.findings]
    .map((finding, index) => ({
      finding,
      key: `${finding.code}-${String(index)}`,
    }))
    .sort(
      (a, b) =>
        severityOrder[a.finding.severity] - severityOrder[b.finding.severity],
    );
  const count = (severity: Severity) =>
    all.filter(({ finding }) => finding.severity === severity).length;
  const findings =
    filter === "all"
      ? all
      : all.filter(({ finding }) => finding.severity === filter);

  const render = (finding: Finding, text: string): string =>
    formatMessage(locale, text, localParams(snapshot, finding, t, locale));
  const checkedAt = formatDateTime(snapshot.validationTime, locale);

  return (
    <Panel
      area="findings"
      title={t("panel.findings.title")}
      tools={
        all.length === 0 ? undefined : (
          <SegmentedControl
            size="small"
            aria-label={t("findings.filter")}
            items={[
              { id: "all", label: t("findings.all"), count: all.length },
              {
                id: "error",
                label: t("findings.errors"),
                count: count("error"),
              },
              {
                id: "warning",
                label: t("findings.warnings"),
                count: count("warning"),
              },
              { id: "info", label: t("findings.notes"), count: count("info") },
            ]}
            selected={filter}
            onChange={setFilter}
          />
        )
      }
      detail={
        all.length === 0
          ? t("findings.checkedAt", { date: checkedAt })
          : t("findings.countCheckedAt", {
              count: all.length,
              date: checkedAt,
            })
      }
    >
      {findings.length === 0 ? (
        <EmptyState>{t("panel.findings.empty")}</EmptyState>
      ) : (
        <ul className={styles.list}>
          {findings.map(({ finding, key }) => {
            const text = texts[finding.code];
            const expanded = open === key;
            const source = findingDefinition(finding.code).source;
            const objectId = objectOfFinding(snapshot, finding);
            return (
              <li
                key={key}
                className={styles.finding}
                data-related={
                  (objectId !== null && objectId === selected) || undefined
                }
              >
                <button
                  type="button"
                  className={styles.row}
                  aria-expanded={expanded}
                  onClick={() => {
                    setOpen(expanded ? null : key);
                    // Opening a finding shows its object (S-03-17).
                    if (!expanded && objectId !== null) {
                      select(objectId);
                    }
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
                          <SourceLinks source={source} />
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
