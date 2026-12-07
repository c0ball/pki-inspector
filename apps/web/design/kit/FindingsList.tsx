// SPDX-License-Identifier: Apache-2.0
/**
 * Findings pane (mockup of the S4 findings list): filter by severity, one row
 * per finding, what / why / how to fix when expanded.
 */
import { CaretDownIcon, CaretRightIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Panel } from "../../src/components/Panel.tsx";
import { SegmentedControl } from "../../src/components/SegmentedControl.tsx";
import { EmptyState } from "../../src/components/StateMessage.tsx";
import { StatusMark } from "../../src/components/status/StatusMark.tsx";
import { formatDateTime } from "../../src/components/format/date.ts";
import type { MockFinding } from "../fixtures/types.ts";
import { useBilingual, type Bilingual } from "./copy.ts";
import styles from "./FindingsList.module.css";

const copy: Bilingual<
  | "findings"
  | "all"
  | "errors"
  | "warnings"
  | "notes"
  | "what"
  | "why"
  | "fix"
  | "source"
  | "checkTime"
  | "empty"
> = {
  en: {
    findings: "Findings",
    all: "All",
    errors: "Errors",
    warnings: "Warnings",
    notes: "Notes",
    what: "What happened",
    why: "Why it matters",
    fix: "How to fix it",
    source: "Source",
    checkTime: "Checked at {time}",
    empty: "No findings.",
  },
  de: {
    findings: "Befunde",
    all: "Alle",
    errors: "Fehler",
    warnings: "Warnungen",
    notes: "Hinweise",
    what: "Was passiert ist",
    why: "Warum es wichtig ist",
    fix: "So behebst du es",
    source: "Quelle",
    checkTime: "Geprüft am {time}",
    empty: "Keine Befunde.",
  },
};

type Filter = "all" | "error" | "warning" | "info";

interface FindingsListProps {
  readonly findings: readonly MockFinding[];
  readonly checkTime: string;
  /** Finding open at the start. */
  readonly expanded?: string | null;
  /** Findings that belong to the selected object are marked. */
  readonly related?: readonly string[];
}

export function FindingsList({
  findings,
  checkTime,
  expanded: initiallyExpanded = null,
  related = [],
}: FindingsListProps) {
  const { c, locale } = useBilingual(copy);
  const [filter, setFilter] = useState<Filter>("all");
  const [expanded, setExpanded] = useState<string | null>(initiallyExpanded);
  const count = (severity: MockFinding["severity"]): number =>
    findings.filter((finding) => finding.severity === severity).length;
  const visible = findings.filter(
    (finding) => filter === "all" || finding.severity === filter,
  );
  return (
    <Panel
      area="findings"
      title={c("findings")}
      tools={
        <>
          <SegmentedControl
            aria-label={c("findings")}
            items={[
              { id: "all", label: c("all"), count: findings.length },
              { id: "error", label: c("errors"), count: count("error") },
              { id: "warning", label: c("warnings"), count: count("warning") },
              { id: "info", label: c("notes"), count: count("info") },
            ]}
            selected={filter}
            onChange={setFilter}
          />
          <span className={styles.checkTime}>
            {c("checkTime", { time: formatDateTime(checkTime, locale) })}
          </span>
        </>
      }
    >
      {findings.length === 0 && <EmptyState>{c("empty")}</EmptyState>}
      <ul className={styles.list}>
        {visible.map((finding) => {
          const expandable = finding.what[locale] !== "";
          const open = expanded === finding.id && expandable;
          return (
            <li
              key={finding.id}
              className={styles.finding}
              data-related={related.includes(finding.id) || undefined}
            >
              <button
                type="button"
                className={styles.row}
                aria-expanded={expandable ? open : undefined}
                onClick={() => {
                  setExpanded(open ? null : finding.id);
                }}
              >
                <span className={styles.caret} aria-hidden>
                  {!expandable ? null : open ? (
                    <CaretDownIcon weight="bold" />
                  ) : (
                    <CaretRightIcon weight="bold" />
                  )}
                </span>
                <StatusMark state={finding.severity} variant="symbol" />
                <span className={styles.title}>{finding.title[locale]}</span>
                <span className={styles.subject}>{finding.subject}</span>
                <code className={styles.code}>{finding.code}</code>
              </button>
              {open && (
                <div className={styles.body}>
                  <div>
                    <h4 className={styles.heading}>{c("what")}</h4>
                    <p>{finding.what[locale]}</p>
                  </div>
                  <div>
                    <h4 className={styles.heading}>{c("why")}</h4>
                    <p>{finding.why[locale]}</p>
                  </div>
                  <div>
                    <h4 className={styles.heading}>{c("fix")}</h4>
                    <p>{finding.fix[locale]}</p>
                    {finding.source !== undefined && (
                      <p className={styles.source}>
                        {c("source")}: {finding.source}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
