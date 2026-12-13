// SPDX-License-Identifier: Apache-2.0
import { CaretDownIcon, CaretRightIcon } from "@phosphor-icons/react";
import {
  ALGORITHM_GUIDANCE_DATE,
  findingDefinition,
  findingTextsDe,
  findingTextsEn,
  type Finding,
  type Severity,
} from "@pki-inspector/core";
import { useEffect, useState } from "react";
import { InfoPopover } from "../../components/InfoPopover.tsx";
import { Panel } from "../../components/Panel.tsx";
import { Switch } from "../../components/Switch.tsx";
import { SegmentedControl } from "../../components/SegmentedControl.tsx";
import { EmptyState } from "../../components/StateMessage.tsx";
import { StatusMark } from "../../components/status/StatusMark.tsx";
import { formatMessage } from "../../i18n/i18n.ts";
import { useT } from "../../i18n/useT.ts";
import { usePreferences } from "../../state/preferences.ts";
import { useEngine } from "../../state/engine.ts";
import { formatDate, formatDateTime } from "../../components/format/date.ts";
import { useFindingFocus } from "../../state/findingFocus.ts";
import { useSelection } from "../../state/selection.ts";
import {
  localParams,
  objectOfFinding,
  subjectOf,
} from "../inventory/describe.ts";
import styles from "./FindingsPanel.module.css";
import { SourceLinks } from "./SourceLinks.tsx";

/** Sources the popover of the precautionary checks names (S-09-11). */
const precautionarySources = [
  ...(findingDefinition("ALG.KEY_UNDER_SUSPICION").sources ?? []),
  ...(findingDefinition("ALG.QUANTUM_DEADLINE").sources ?? []),
];

/** Switch and explanation of the precautionary checks (S-09-7, S-09-11). */
function PrecautionaryControl() {
  const t = useT();
  const locale = usePreferences((state) => state.locale);
  const on = usePreferences((state) => state.precautionary);
  const setOn = usePreferences((state) => state.setPrecautionary);
  return (
    <span className={styles.precautionary}>
      <Switch isSelected={on} onChange={setOn}>
        {t("precautionary.label")}
      </Switch>
      <InfoPopover
        label={t("precautionary.about")}
        title={t("precautionary.label")}
      >
        <p>{t("precautionary.what")}</p>
        <p>{t("precautionary.caveat")}</p>
        <p>
          {t("precautionary.asOf", {
            date: formatDate(ALGORITHM_GUIDANCE_DATE, locale),
          })}
        </p>
        <p className={styles.popoverSources}>
          {t("findings.sources")}:{" "}
          <SourceLinks sources={precautionarySources} />
        </p>
      </InfoPopover>
    </span>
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

  // A mark elsewhere asks to open one of the findings of an object (S-09-8).
  const request = useFindingFocus((state) => state.request);
  const done = useFindingFocus((state) => state.done);
  useEffect(() => {
    if (request === null) {
      return;
    }
    done();
    const match = all.find(
      ({ finding }) =>
        finding.code === request.code &&
        finding.refs.some(
          (ref) => ref.kind === "object" && ref.id === request.objectId,
        ),
    );
    if (match === undefined) {
      return;
    }
    setFilter("all");
    setOpen(match.key);
    requestAnimationFrame(() => {
      const row = document.querySelector<HTMLButtonElement>(
        `[data-finding-key="${match.key}"] button`,
      );
      row?.scrollIntoView({ block: "nearest" });
      row?.focus();
    });
  }, [request, done, all]);

  const render = (finding: Finding, text: string): string =>
    formatMessage(locale, text, localParams(snapshot, finding, t, locale));
  const checkedAt = formatDateTime(snapshot.validationTime, locale);

  return (
    <Panel
      area="findings"
      title={t("panel.findings.title")}
      tools={
        <span className={styles.tools}>
          <PrecautionaryControl />
          {all.length > 0 && (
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
                {
                  id: "info",
                  label: t("findings.notes"),
                  count: count("info"),
                },
              ]}
              selected={filter}
              onChange={setFilter}
            />
          )}
        </span>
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
            const sources = findingDefinition(finding.code).sources ?? [];
            const objectId = objectOfFinding(snapshot, finding);
            return (
              <li
                key={key}
                data-finding-key={key}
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
                      {sources.length > 0 && (
                        <p className={styles.source}>
                          {t(
                            sources.length > 1
                              ? "findings.sources"
                              : "findings.source",
                          )}
                          : <SourceLinks sources={sources} />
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
