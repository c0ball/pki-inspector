// SPDX-License-Identifier: Apache-2.0
/**
 * Reference screen of direction C (S-01b-5): a Vault response after a CA
 * rotation, with an error, warnings, a missing root and a selected leaf.
 * Built from the real building blocks; only the chain spine is a mockup
 * until the chain graph is built (S5).
 */
import {
  ArrowSquareOutIcon,
  CaretDownIcon,
  CaretRightIcon,
  CheckCircleIcon,
  FileTextIcon,
  InfoIcon,
  PlusIcon,
} from "@phosphor-icons/react";
import { useState, type ReactNode } from "react";
import { Button } from "react-aria-components";
import { Signet } from "../../src/components/brand/Signet.tsx";
import controls from "../../src/components/controls.module.css";
import { IconButton } from "../../src/components/IconButton.tsx";
import { Notice } from "../../src/components/Notice.tsx";
import { ObjectList } from "../../src/components/ObjectList.tsx";
import { Panel } from "../../src/components/Panel.tsx";
import { SegmentedControl } from "../../src/components/SegmentedControl.tsx";
import { RoleBadge, RoleIcon } from "../../src/components/icons/RoleIcon.tsx";
import { StatusMark } from "../../src/components/status/StatusMark.tsx";
import {
  elapsedShare,
  formatDate,
  formatDateTime,
  formatRelative,
} from "../../src/components/format/date.ts";
import { DateTimeValue } from "../../src/components/values/DateTimeValue.tsx";
import { DistinguishedName } from "../../src/components/values/DistinguishedName.tsx";
import { Fields, Section } from "../../src/components/values/Fields.tsx";
import { HexValue } from "../../src/components/values/HexValue.tsx";
import { SerialNumber } from "../../src/components/values/SerialNumber.tsx";
import { UnsafeText } from "../../src/components/values/UnsafeText.tsx";
import {
  LanguageSwitch,
  ThemeSwitch,
} from "../../src/features/preferences/PreferenceSwitches.tsx";
import { formatMessage, type Locale } from "../../src/i18n/i18n.ts";
import { useT } from "../../src/i18n/useT.ts";
import { usePreferences } from "../../src/state/preferences.ts";
import {
  checkTime,
  findings,
  input,
  issuingCa1,
  issuingCa2,
  leaf,
  placeholderRoot,
  type MockCertificate,
  type MockFinding,
} from "../fixtures/vaultRotation.ts";
import { referenceCopy, type ReferenceCopyKey } from "./referenceCopy.ts";
import styles from "./ReferenceScreen.module.css";

type Selection = "leaf" | "ca2" | "ca1" | "key" | "root";

function isSelection(value: string): value is Selection {
  return ["leaf", "ca2", "ca1", "key", "root"].includes(value);
}

export function useCopy(): {
  readonly locale: Locale;
  readonly c: (
    key: ReferenceCopyKey,
    params?: Record<string, string>,
  ) => string;
} {
  const locale = usePreferences((state) => state.locale);
  return {
    locale,
    c: (key, params) =>
      formatMessage(locale, referenceCopy[locale][key], params),
  };
}

const certificates: Readonly<Record<"leaf" | "ca2" | "ca1", MockCertificate>> =
  { leaf, ca2: issuingCa2, ca1: issuingCa1 };

export function ReferenceScreen() {
  const [selection, setSelection] = useState<Selection>("leaf");
  return (
    <div className={styles.screen}>
      <Header />
      <div className={styles.workspace}>
        <Inventory selection={selection} onSelect={setSelection} />
        <div className={styles.center}>
          <div className={styles.upper}>
            <Chain selection={selection} onSelect={setSelection} />
            <Inspector selection={selection} />
          </div>
          <Findings />
        </div>
      </div>
    </div>
  );
}

export function Header() {
  const t = useT();
  return (
    <header className={styles.header}>
      <div className={styles.brand}>
        <Signet />
        <span className={styles.wordmark}>{t("app.name")}</span>
      </div>
      <div className={styles.headerTools}>
        <LanguageSwitch />
        <ThemeSwitch />
        <IconButton label={t("about.open")} icon={<InfoIcon aria-hidden />} />
      </div>
    </header>
  );
}

/* ---------------------------------------------------------------- inventory */

function Inventory({
  selection,
  onSelect,
}: {
  readonly selection: Selection;
  readonly onSelect: (selection: Selection) => void;
}) {
  const { c, locale } = useCopy();
  return (
    <Panel
      area="input"
      tone="window"
      title={c("inventory")}
      tools={
        <Button className={controls.quiet}>
          <PlusIcon weight="bold" aria-hidden />
          {c("addInput")}
        </Button>
      }
    >
      <div className={styles.inventoryBody}>
        <section className={styles.inputBlock}>
          <div className={styles.inputHead}>
            <FileTextIcon className={styles.inputIcon} aria-hidden />
            <div className={styles.inputText}>
              <span className={styles.inputName}>{input.name}</span>
              <span className={styles.inputKind}>{c("inputKind")}</span>
            </div>
          </div>
          <p className={styles.inputSummary}>{c("inputSummary")}</p>
          <Notice state="privateKey" title={c("keyTitle")}>
            {c("keyBody")}
          </Notice>
        </section>
        <h3 className={styles.listTitle}>{c("objects")}</h3>
        <ObjectList
          aria-label={c("objects")}
          selected={selection}
          onSelect={(id) => {
            if (isSelection(id)) {
              onSelect(id);
            }
          }}
          items={[
            {
              id: "leaf",
              role: "leaf",
              name: leaf.commonName,
              meta: c("leafMeta"),
              state: "expiring",
            },
            {
              id: "ca2",
              role: "intermediate",
              name: issuingCa2.commonName,
              meta: c("ca2Meta", {
                date: formatDate(issuingCa2.validity.notAfter, locale),
              }),
              state: "ok",
            },
            {
              id: "ca1",
              role: "intermediate",
              name: issuingCa1.commonName,
              meta: c("ca1Meta"),
              state: "info",
            },
            {
              id: "key",
              role: "key",
              name: c("keyName"),
              meta: c("keyMeta"),
              state: "privateKey",
            },
            {
              id: "root",
              role: "placeholder",
              name: placeholderRoot.commonName,
              meta: c("rootMeta"),
              state: "placeholder",
            },
          ]}
        />
      </div>
    </Panel>
  );
}

/* -------------------------------------------------------------------- chain */

function Chain({
  selection,
  onSelect,
}: {
  readonly selection: Selection;
  readonly onSelect: (selection: Selection) => void;
}) {
  const { c, locale } = useCopy();
  return (
    <Panel area="graph" title={c("chain")} detail={c("chainSummary")}>
      <div className={styles.canvas}>
        <ol className={styles.spine}>
          <li className={styles.node} data-kind="placeholder">
            <SpineNode
              selected={selection === "root"}
              onSelect={() => {
                onSelect("root");
              }}
              marker="placeholder"
              name={placeholderRoot.commonName}
              meta={
                <>
                  <StatusMark state="placeholder" />
                  {c("rootMissing")}{" "}
                  <span className={styles.url}>
                    {placeholderRoot.aia}
                    <ArrowSquareOutIcon aria-hidden />
                  </span>
                </>
              }
            />
          </li>
          <li className={styles.edge} data-kind="unchecked">
            <StatusMark state="unverifiable" label={c("edgeUnchecked")} />
          </li>
          <li className={styles.node}>
            <SpineNode
              selected={selection === "ca2"}
              onSelect={() => {
                onSelect("ca2");
              }}
              marker="ok"
              name={issuingCa2.commonName}
              meta={`Intermediate, ${issuingCa2.algorithm}, ${c("validUntil", {
                date: formatDate(issuingCa2.validity.notAfter, locale),
              })}`}
            />
            <aside className={styles.aside} data-tone="error">
              <button
                type="button"
                className={styles.asideObject}
                aria-current={selection === "ca1" ? "true" : undefined}
                onClick={() => {
                  onSelect("ca1");
                }}
              >
                <RoleIcon role="intermediate" decorative />
                <span>{issuingCa1.commonName}</span>
              </button>
              <StatusMark state="error" label={c("ca1Aside")} />
            </aside>
          </li>
          <li className={styles.edge} data-kind="valid">
            <StatusMark state="ok" label={c("edgeValid")} />
          </li>
          <li className={styles.node} data-kind="leaf">
            <SpineNode
              selected={selection === "leaf"}
              onSelect={() => {
                onSelect("leaf");
              }}
              marker="expiring"
              name={leaf.commonName}
              meta={`Leaf, ${leaf.algorithm}, ${c("expiresMeta", {
                relative: formatRelative(
                  leaf.validity.notAfter,
                  checkTime,
                  locale,
                ),
              })}`}
            />
            <aside className={styles.aside} data-tone="key">
              <span className={styles.asideLink}>{c("sameKey")}</span>
              <button
                type="button"
                className={styles.asideObject}
                aria-current={selection === "key" ? "true" : undefined}
                onClick={() => {
                  onSelect("key");
                }}
              >
                <RoleIcon role="key" decorative />
                <span>{c("keyName")}</span>
              </button>
            </aside>
          </li>
        </ol>
      </div>
    </Panel>
  );
}

function SpineNode({
  selected,
  onSelect,
  marker,
  name,
  meta,
  badge,
}: {
  readonly selected: boolean;
  readonly onSelect: () => void;
  readonly marker: "placeholder" | "ok" | "expiring";
  readonly name: string;
  readonly meta: ReactNode;
  readonly badge?: ReactNode;
}) {
  return (
    <button
      type="button"
      className={styles.nodeButton}
      aria-current={selected ? "true" : undefined}
      onClick={onSelect}
    >
      <span className={styles.marker} data-marker={marker} aria-hidden />
      <span className={styles.nodeText}>
        <span className={styles.nodeName}>
          {name}
          {badge}
        </span>
        <span className={styles.nodeMeta}>{meta}</span>
      </span>
    </button>
  );
}

/* ---------------------------------------------------------------- inspector */

function Inspector({ selection }: { readonly selection: Selection }) {
  const { c } = useCopy();
  const certificate =
    selection === "leaf" || selection === "ca2" || selection === "ca1"
      ? certificates[selection]
      : leaf;
  return (
    <Panel area="details" title={c("details")}>
      <div className={styles.inspectorBody}>
        <CertificateDetails certificate={certificate} />
      </div>
    </Panel>
  );
}

function CertificateDetails({
  certificate,
}: {
  readonly certificate: MockCertificate;
}) {
  const { c, locale } = useCopy();
  const share = elapsedShare(
    certificate.validity.notBefore,
    certificate.validity.notAfter,
    checkTime,
  );
  const relative = formatRelative(
    certificate.validity.notAfter,
    checkTime,
    locale,
  );
  const issuerName = certificate.issuer.rdns[0]?.[1] ?? "";
  return (
    <article className={styles.details}>
      <header className={styles.detailsHead}>
        <RoleBadge role={certificate.role} />
        <h3 className={styles.detailsName}>
          <UnsafeText value={certificate.commonName} />
        </h3>
        <p className={styles.detailsIssuer}>
          {c("issuedBy", { name: issuerName })}
        </p>
        <div className={styles.badges}>
          {certificate.status === "expiring" && (
            <StatusMark
              state="expiring"
              variant="badge"
              label={c("expiresIn", { relative })}
            />
          )}
          {certificate.inPath ? (
            <StatusMark state="ok" variant="badge" label={c("edgeValid")} />
          ) : (
            <StatusMark state="info" variant="badge" label={c("ca1Meta")} />
          )}
        </div>
      </header>

      <Section title={c("validity")}>
        <Fields
          fields={[
            {
              label: c("notBefore"),
              value: formatDateTime(certificate.validity.notBefore, locale),
            },
            {
              label: c("notAfter"),
              value: (
                <DateTimeValue
                  value={certificate.validity.notAfter}
                  checkTime={checkTime}
                />
              ),
            },
          ]}
        />
        <div
          className={styles.lifetime}
          data-state={certificate.status === "expiring" ? "warning" : "ok"}
          role="img"
          aria-label={`${String(Math.round(share * 100))} %`}
        >
          <span
            className={styles.lifetimeFill}
            style={{ inlineSize: `${String(share * 100)}%` }}
          />
        </div>
      </Section>

      <Section title={c("subject")}>
        <DistinguishedName
          rdns={certificate.subject.rdns.map(([type, value]) => ({
            type,
            value,
          }))}
        />
      </Section>

      {certificate.sans.length > 0 && (
        <Section title={c("sans")}>
          <Fields
            fields={certificate.sans.map((san) => ({
              label: san.type === "dns" ? "DNS" : "IP",
              value:
                san.type === "ip" ? (
                  <span className={styles.mono}>{san.value}</span>
                ) : (
                  <UnsafeText value={san.value} />
                ),
            }))}
          />
        </Section>
      )}

      <Section title={c("issuer")}>
        <DistinguishedName
          rdns={certificate.issuer.rdns.map(([type, value]) => ({
            type,
            value,
          }))}
        />
      </Section>

      <Section title={c("publicKey")}>
        <Fields
          fields={[{ label: c("algorithm"), value: certificate.algorithm }]}
        />
        {certificate.role === "leaf" && (
          <p className={styles.keyMatch}>
            <CheckCircleIcon weight="fill" aria-hidden />
            {c("keyMatches")}
          </p>
        )}
      </Section>

      <Section title={c("identifiers")}>
        <SerialNumber
          label={c("serial")}
          hex={certificate.serial.hex}
          decimal={certificate.serial.decimal}
        />
        <HexValue label={c("sha256")} value={certificate.fingerprints.sha256} />
        <HexValue label={c("sha1")} value={certificate.fingerprints.sha1} />
        <HexValue label={c("ski")} value={certificate.ski} />
        <HexValue label={c("aki")} value={certificate.aki} />
      </Section>
    </article>
  );
}

/* ----------------------------------------------------------------- findings */

function Findings() {
  const { c, locale } = useCopy();
  const [filter, setFilter] = useState<"all" | "error" | "warning" | "info">(
    "all",
  );
  const [expanded, setExpanded] = useState<string | null>("f1");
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
              { id: "all", label: c("filterAll"), count: findings.length },
              { id: "error", label: c("filterErrors"), count: count("error") },
              {
                id: "warning",
                label: c("filterWarnings"),
                count: count("warning"),
              },
              { id: "info", label: c("filterNotes"), count: count("info") },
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
      <ul className={styles.findingList}>
        {visible.map((finding) => {
          const expandable = finding.what[locale] !== "";
          const open = expanded === finding.id && expandable;
          return (
            <li key={finding.id} className={styles.finding}>
              <button
                type="button"
                className={styles.findingRow}
                aria-expanded={expandable ? open : undefined}
                onClick={() => {
                  setExpanded(open ? null : finding.id);
                }}
              >
                <span className={styles.findingCaret} aria-hidden>
                  {!expandable ? null : open ? (
                    <CaretDownIcon weight="bold" />
                  ) : (
                    <CaretRightIcon weight="bold" />
                  )}
                </span>
                <StatusMark state={finding.severity} variant="symbol" />
                <span className={styles.findingTitle}>
                  {finding.title[locale]}
                </span>
                <span className={styles.findingSubject}>{finding.subject}</span>
                <code className={styles.findingCode}>{finding.code}</code>
              </button>
              {open && (
                <div className={styles.findingBody}>
                  <div>
                    <h4 className={styles.findingHeading}>{c("what")}</h4>
                    <p>{finding.what[locale]}</p>
                  </div>
                  <div>
                    <h4 className={styles.findingHeading}>{c("why")}</h4>
                    <p>{finding.why[locale]}</p>
                  </div>
                  <div>
                    <h4 className={styles.findingHeading}>{c("fix")}</h4>
                    <p>{finding.fix[locale]}</p>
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
