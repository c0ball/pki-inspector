// SPDX-License-Identifier: Apache-2.0
/**
 * Reference screen of direction C (S-01b-5): a Vault response after a CA
 * rotation, with an error, warnings, a missing root and a selected leaf.
 * Interim review happens on this screen before the remaining mockups.
 */
import {
  ArrowSquareOutIcon,
  CaretDownIcon,
  CaretRightIcon,
  CheckIcon,
  CheckCircleIcon,
  CopyIcon,
  FileTextIcon,
  InfoIcon,
  KeyIcon,
  PlusIcon,
} from "@phosphor-icons/react";
import { useState, type ReactNode } from "react";
import { Button, ToggleButton, ToggleButtonGroup } from "react-aria-components";
import { Signet } from "../../src/components/brand/Signet.tsx";
import { RoleIcon, type Role } from "../../src/components/icons/RoleIcon.tsx";
import { StatusMark } from "../../src/components/status/StatusMark.tsx";
import type { StatusState } from "../../src/components/status/status.ts";
import {
  elapsedShare,
  formatDate,
  formatDateTime,
  formatRelative,
} from "../../src/components/format/date.ts";
import { hexLines } from "../../src/components/format/hex.ts";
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
import controls from "../../src/components/controls.module.css";
import styles from "./ReferenceScreen.module.css";

type Selection = "leaf" | "ca2" | "ca1" | "key" | "root";

function useCopy(): {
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

function Header() {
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
        <Button className={styles.iconButton} aria-label={t("about.open")}>
          <InfoIcon weight="regular" aria-hidden />
        </Button>
      </div>
    </header>
  );
}

function PaneHeader({
  title,
  detail,
  children,
}: {
  readonly title: string;
  readonly detail?: string;
  readonly children?: ReactNode;
}) {
  return (
    <div className={styles.paneHeader}>
      <h2 className={styles.paneTitle}>{title}</h2>
      {detail !== undefined && (
        <span className={styles.paneDetail}>{detail}</span>
      )}
      {children !== undefined && (
        <div className={styles.paneTools}>{children}</div>
      )}
    </div>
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
  const rows: readonly {
    id: Selection;
    role: Role;
    name: string;
    meta: string;
    state: StatusState;
  }[] = [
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
  ];
  return (
    <aside className={styles.inventory} aria-label={c("inventory")}>
      <PaneHeader title={c("inventory")}>
        <Button className={styles.quietButton}>
          <PlusIcon weight="bold" aria-hidden />
          {c("addInput")}
        </Button>
      </PaneHeader>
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
          <div className={styles.keyNotice} role="note">
            <KeyIcon className={styles.keyIcon} weight="fill" aria-hidden />
            <div>
              <p className={styles.keyTitle}>{c("keyTitle")}</p>
              <p className={styles.keyBody}>{c("keyBody")}</p>
            </div>
          </div>
        </section>
        <h3 className={styles.listTitle}>{c("objects")}</h3>
        <ul className={styles.objectList}>
          {rows.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                className={styles.objectRow}
                aria-current={selection === row.id ? "true" : undefined}
                data-placeholder={row.role === "placeholder" || undefined}
                onClick={() => {
                  onSelect(row.id);
                }}
              >
                <span className={styles.objectIcon}>
                  <RoleIcon role={row.role} decorative />
                </span>
                <span className={styles.objectText}>
                  <span className={styles.objectName}>{row.name}</span>
                  <span className={styles.objectMeta}>{row.meta}</span>
                </span>
                <StatusMark state={row.state} variant="symbol" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </aside>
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
    <section className={styles.chainPane} aria-label={c("chain")}>
      <PaneHeader title={c("chain")} detail={c("chainSummary")} />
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
    </section>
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
    <section className={styles.inspector} aria-label={c("details")}>
      <PaneHeader title={c("details")} />
      <div className={styles.inspectorBody}>
        <CertificateDetails certificate={certificate} />
      </div>
    </section>
  );
}

function CertificateDetails({
  certificate,
}: {
  readonly certificate: MockCertificate;
}) {
  const { c, locale } = useCopy();
  const [serialForm, setSerialForm] = useState<"hex" | "decimal">("hex");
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
        <span className={styles.detailsKind}>
          <RoleIcon role={certificate.role} decorative />
          {certificate.role === "leaf"
            ? c("leafCertificate")
            : c("intermediateCertificate")}
        </span>
        <h3 className={styles.detailsName}>{certificate.commonName}</h3>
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
          {certificate.inPath && (
            <StatusMark state="ok" variant="badge" label={c("edgeValid")} />
          )}
          {!certificate.inPath && (
            <StatusMark state="info" variant="badge" label={c("ca1Meta")} />
          )}
        </div>
      </header>

      <Section title={c("validity")}>
        <dl className={styles.fields}>
          <dt>{c("notBefore")}</dt>
          <dd>{formatDateTime(certificate.validity.notBefore, locale)}</dd>
          <dt>{c("notAfter")}</dt>
          <dd>
            {formatDateTime(certificate.validity.notAfter, locale)}
            <span className={styles.secondary}> ({relative})</span>
          </dd>
        </dl>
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
        <NameFields name={certificate.subject} />
      </Section>

      {certificate.sans.length > 0 && (
        <Section title={c("sans")}>
          <ul className={styles.sanList}>
            {certificate.sans.map((san) => (
              <li key={san.value} className={styles.san}>
                <span className={styles.sanType}>
                  {san.type === "dns" ? "DNS" : "IP"}
                </span>
                <span className={san.type === "ip" ? styles.mono : undefined}>
                  {san.value}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title={c("issuer")}>
        <NameFields name={certificate.issuer} />
      </Section>

      <Section title={c("publicKey")}>
        <dl className={styles.fields}>
          <dt>{c("algorithm")}</dt>
          <dd>{certificate.algorithm}</dd>
        </dl>
        {certificate.role === "leaf" && (
          <p className={styles.keyMatch}>
            <CheckCircleIcon weight="fill" aria-hidden />
            {c("keyMatches")}
          </p>
        )}
      </Section>

      <Section title={c("identifiers")}>
        <div className={styles.identifier}>
          <div className={styles.identifierHead}>
            <span className={styles.identifierLabel}>{c("serial")}</span>
            <ToggleButtonGroup
              className={styles.miniSegments}
              aria-label={c("serial")}
              selectionMode="single"
              disallowEmptySelection
              selectedKeys={[serialForm]}
              onSelectionChange={(keys) => {
                const key = keys.values().next().value;
                if (key === "hex" || key === "decimal") {
                  setSerialForm(key);
                }
              }}
            >
              <ToggleButton id="hex" className={styles.miniSegment}>
                {c("hex")}
              </ToggleButton>
              <ToggleButton id="decimal" className={styles.miniSegment}>
                {c("decimal")}
              </ToggleButton>
            </ToggleButtonGroup>
            <CopyButton label={c("copy", { what: c("serial") })} />
          </div>
          <HexValue
            value={
              serialForm === "hex"
                ? certificate.serial.hex
                : certificate.serial.decimal
            }
            plain={serialForm === "decimal"}
          />
        </div>
        <Identifier
          label={c("sha256")}
          value={certificate.fingerprints.sha256}
        />
        <Identifier label={c("sha1")} value={certificate.fingerprints.sha1} />
        <Identifier label={c("ski")} value={certificate.ski} />
        <Identifier label={c("aki")} value={certificate.aki} />
      </Section>
    </article>
  );
}

function Section({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <section className={styles.section}>
      <h4 className={styles.sectionTitle}>{title}</h4>
      {children}
    </section>
  );
}

function NameFields({ name }: { readonly name: MockCertificate["subject"] }) {
  return (
    <dl className={styles.fields}>
      {name.rdns.map(([type, value]) => (
        <div key={`${type}=${value}`} className={styles.fieldRow}>
          <dt className={styles.rdnType}>{type}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Identifier({
  label,
  value,
}: {
  readonly label: string;
  readonly value: string;
}) {
  const { c } = useCopy();
  return (
    <div className={styles.identifier}>
      <div className={styles.identifierHead}>
        <span className={styles.identifierLabel}>{label}</span>
        <CopyButton label={c("copy", { what: label })} />
      </div>
      <HexValue value={value} />
    </div>
  );
}

function HexValue({
  value,
  plain = false,
}: {
  readonly value: string;
  readonly plain?: boolean;
}) {
  if (plain) {
    return <p className={styles.hex}>{value}</p>;
  }
  return (
    <p className={styles.hex}>
      {hexLines(value).map((line) => (
        <span key={line} className={styles.hexLine}>
          {line}
        </span>
      ))}
    </p>
  );
}

function CopyButton({ label }: { readonly label: string }) {
  const { c } = useCopy();
  const [copied, setCopied] = useState(false);
  return (
    <Button
      className={styles.copyButton}
      aria-label={copied ? c("copied") : label}
      data-copied={copied || undefined}
      onPress={() => {
        setCopied(true);
        window.setTimeout(() => {
          setCopied(false);
        }, 1400);
      }}
    >
      {copied ? (
        <CheckIcon weight="bold" aria-hidden />
      ) : (
        <CopyIcon weight="regular" aria-hidden />
      )}
    </Button>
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
  const filters = [
    { id: "all", label: c("filterAll"), count: findings.length },
    { id: "error", label: c("filterErrors"), count: count("error") },
    { id: "warning", label: c("filterWarnings"), count: count("warning") },
    { id: "info", label: c("filterNotes"), count: count("info") },
  ] as const;
  return (
    <section className={styles.findings} aria-label={c("findings")}>
      <PaneHeader title={c("findings")}>
        <ToggleButtonGroup
          className={controls.group}
          aria-label={c("findings")}
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[filter]}
          onSelectionChange={(keys) => {
            const key = keys.values().next().value;
            if (
              key === "all" ||
              key === "error" ||
              key === "warning" ||
              key === "info"
            ) {
              setFilter(key);
            }
          }}
        >
          {filters.map((entry) => (
            <ToggleButton
              key={entry.id}
              id={entry.id}
              className={controls.toggle}
            >
              {entry.label}
              <span className={styles.segmentCount}>{entry.count}</span>
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        <span className={styles.paneDetail}>
          {c("checkTime", { time: formatDateTime(checkTime, locale) })}
        </span>
      </PaneHeader>
      <ul className={styles.findingList}>
        {visible.map((finding) => {
          const open = expanded === finding.id && finding.what[locale] !== "";
          return (
            <li
              key={finding.id}
              className={styles.finding}
              data-open={open || undefined}
            >
              <button
                type="button"
                className={styles.findingRow}
                aria-expanded={finding.what[locale] === "" ? undefined : open}
                onClick={() => {
                  setExpanded(open ? null : finding.id);
                }}
              >
                <span className={styles.findingCaret} aria-hidden>
                  {finding.what[locale] === "" ? null : open ? (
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
    </section>
  );
}
