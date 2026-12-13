// SPDX-License-Identifier: Apache-2.0
/**
 * Gallery pages for the building blocks (S-01b-13), each in the states a view
 * will need. Data is invented; the long and hostile strings are on purpose.
 */
import {
  ArrowClockwiseIcon,
  FilesIcon,
  GearSixIcon,
  PlusIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import { useState, type ReactNode } from "react";
import { Button } from "react-aria-components";
import ecP256Csr from "../../../../corpus/algorithms/ec-p256/leaf.csr?raw";
import controls from "../../src/components/controls.module.css";
import { Dialog } from "../../src/components/Dialog.tsx";
import { IconButton } from "../../src/components/IconButton.tsx";
import { RoleBadge } from "../../src/components/icons/RoleIcon.tsx";
import { Loading } from "../../src/components/Loading.tsx";
import { Notice } from "../../src/components/Notice.tsx";
import {
  ObjectList,
  type ObjectListItem,
} from "../../src/components/ObjectList.tsx";
import { Panel } from "../../src/components/Panel.tsx";
import { InfoPopover } from "../../src/components/InfoPopover.tsx";
import { SegmentedControl } from "../../src/components/SegmentedControl.tsx";
import { Switch } from "../../src/components/Switch.tsx";
import { EmptyState, ErrorState } from "../../src/components/StateMessage.tsx";
import { StatusMark } from "../../src/components/status/StatusMark.tsx";
import { Table } from "../../src/components/Table.tsx";
import { Tabs } from "../../src/components/Tabs.tsx";
import { CopyButton } from "../../src/components/values/CopyButton.tsx";
import { DateTimeValue } from "../../src/components/values/DateTimeValue.tsx";
import { DistinguishedName } from "../../src/components/values/DistinguishedName.tsx";
import { Fields, Section } from "../../src/components/values/Fields.tsx";
import { HexValue } from "../../src/components/values/HexValue.tsx";
import { SerialNumber } from "../../src/components/values/SerialNumber.tsx";
import { UnsafeText } from "../../src/components/values/UnsafeText.tsx";
import csr from "../../src/features/csr/ExtractCsr.module.css";
import { Demo } from "./Demo.tsx";
import styles from "./pages.module.css";

/* ----------------------------------------------------------------- controls */

export function ControlsPage() {
  const [theme, setTheme] = useState<"system" | "light" | "dark">("system");
  const [form, setForm] = useState<"hex" | "decimal">("hex");
  const [precautionaryOff, setPrecautionaryOff] = useState(false);
  const [precautionaryOn, setPrecautionaryOn] = useState(true);
  return (
    <div className={styles.stack}>
      <Demo title="Buttons" note="Default, primary, quiet and disabled.">
        <div className={styles.row}>
          <Button className={controls.button}>
            <FilesIcon aria-hidden />
            Choose files
          </Button>
          <Button className={controls.primary}>Compare</Button>
          <Button className={controls.quiet}>
            <PlusIcon weight="bold" aria-hidden />
            Add input
          </Button>
          <Button className={controls.button} isDisabled>
            Export
          </Button>
        </div>
      </Demo>
      <Demo
        title="Icon buttons"
        note="Symbol only, always with a tooltip that is also the accessible name. Hover or focus one."
      >
        <div className={styles.row}>
          <IconButton label="Settings" icon={<GearSixIcon aria-hidden />} />
          <IconButton
            label="Analyse again"
            icon={<ArrowClockwiseIcon aria-hidden />}
          />
          <IconButton
            label="Remove input"
            icon={<TrashIcon aria-hidden />}
            isDisabled
          />
        </div>
      </Demo>
      <Demo title="Segmented controls" note="Regular, with counts, and small.">
        <div className={styles.column}>
          <SegmentedControl
            aria-label="Theme"
            items={[
              { id: "system", label: "System" },
              { id: "light", label: "Light" },
              { id: "dark", label: "Dark" },
            ]}
            selected={theme}
            onChange={setTheme}
          />
          <SegmentedControl
            aria-label="Findings"
            items={[
              { id: "all", label: "All", count: 12 },
              { id: "error", label: "Errors", count: 2 },
              { id: "warning", label: "Warnings", count: 7 },
              { id: "info", label: "Notes", count: 3 },
            ]}
            selected="all"
            onChange={() => undefined}
          />
          <SegmentedControl
            size="small"
            aria-label="Number format"
            items={[
              { id: "hex", label: "Hex" },
              { id: "decimal", label: "Decimal" },
            ]}
            selected={form}
            onChange={setForm}
          />
        </div>
      </Demo>
      <Demo
        title="Switch and info popover"
        note="An option that takes effect at once; the info symbol explains it (S-09-11)."
      >
        <div className={styles.row}>
          <Switch isSelected={precautionaryOff} onChange={setPrecautionaryOff}>
            Precautionary checks
          </Switch>
          <Switch isSelected={precautionaryOn} onChange={setPrecautionaryOn}>
            Precautionary checks
          </Switch>
          <InfoPopover
            label="Explain precautionary checks"
            title="Precautionary checks"
          >
            <p>
              Also reports keys on curves under suspicion and certificates valid
              beyond the NIST deadlines.
            </p>
            <p>Guidance as of 13 Dec 2026.</p>
          </InfoPopover>
        </div>
      </Demo>
      <Demo title="Tabs" note="Views of the same object in the right pane.">
        <div className={styles.framed}>
          <Tabs
            aria-label="Object views"
            items={[
              {
                id: "details",
                label: "Details",
                content: (
                  <p className={styles.tabContent}>
                    All fields of the selected certificate.
                  </p>
                ),
              },
              {
                id: "comparison",
                label: "Comparison",
                content: (
                  <p className={styles.tabContent}>
                    CSR and certificate side by side.
                  </p>
                ),
              },
            ]}
          />
        </div>
      </Demo>
      <Demo
        title="Dialog"
        note="Dims the window; Escape or a click outside closes it."
      >
        <Dialog
          trigger={<Button className={controls.button}>Open dialog</Button>}
          title="Clear the inventory?"
          actions={<Button className={controls.button}>Keep</Button>}
          closeLabel="Clear"
        >
          <p>
            All loaded inputs and keys are removed from this tab. Nothing is
            stored, so this cannot be undone.
          </p>
        </Dialog>
      </Demo>
      <Demo
        title="Wide dialog"
        note="Room for 64 characters of PEM per line (S-07-5), e.g. for Extract CSR."
      >
        <Dialog
          size="wide"
          trigger={
            <Button className={controls.button}>Open wide dialog</Button>
          }
          title="CSR from this certificate"
        >
          <div className={csr.block}>
            <pre aria-label="ec-p256.algorithms.example.test.csr" tabIndex={0}>
              {ecP256Csr.trimEnd()}
            </pre>
            <CopyButton value={ecP256Csr} what="CSR" />
          </div>
        </Dialog>
      </Demo>
    </div>
  );
}

/* ----------------------------------------------------------------- feedback */

export function FeedbackPage() {
  return (
    <div className={styles.stack}>
      <Demo title="Notices" note="Inside a pane or above the workspace.">
        <div className={styles.column}>
          <Notice state="privateKey" title="Private key loaded">
            Used only to match certificates. It stays in the analysis worker and
            is never shown or exported.
          </Notice>
          <Notice
            state="error"
            role="alert"
            title="The analysis of “bundle.pem” was stopped after 10 seconds"
            onDismiss={() => undefined}
          >
            The inventory has been cleared; please add the other inputs again.
          </Notice>
          <Notice state="warning" title="2 inputs were not recognised">
            See the findings for the first bytes of each.
          </Notice>
          <Notice state="info" title="Checked at a different time">
            Validity is judged at 1 Jan 2027, 00:00 UTC, not now.
          </Notice>
          <Notice state="ok" title="All signatures valid" />
        </div>
      </Demo>
      <Demo
        title="Loading"
        note="Appears only after 300 ms; here without delay."
      >
        <Loading label="Analysing input…" delayMs={0} />
      </Demo>
      <Demo title="Empty and error states" wide>
        <div className={styles.panes}>
          <div className={styles.framed}>
            <Panel area="graph" title="Chain">
              <EmptyState title="No chain yet">
                Add certificates, a Vault response or a bundle. The chain from
                root to leaf appears here.
              </EmptyState>
            </Panel>
          </div>
          <div className={styles.framed}>
            <Panel area="details" title="Details">
              <ErrorState
                title="This certificate cannot be read"
                action={
                  <Button className={controls.button}>Show the bytes</Button>
                }
              >
                The DER structure ends after 812 of 1,204 bytes. The input was
                probably cut off while copying.
              </ErrorState>
            </Panel>
          </div>
        </div>
      </Demo>
    </div>
  );
}

/* ---------------------------------------------------------- lists and tables */

const listItems: readonly ObjectListItem[] = [
  {
    id: "leaf",
    role: "leaf",
    name: "api.example.com",
    meta: "Leaf, expires in 12 days",
    state: "expiring",
  },
  {
    id: "ca",
    role: "intermediate",
    name: "Example Corp Issuing CA 2",
    meta: "Intermediate, valid until 14 Mar 2031",
    state: "ok",
  },
  {
    id: "long",
    role: "leaf",
    name: "very-long-service-name.region-eu-central-1.internal.platform.example.com",
    meta: "Leaf, expired 3 days ago",
    state: "error",
    stateLabel: "Expired",
  },
  {
    id: "bidi",
    role: "leaf",
    name: "payments‮moc.elgoog",
    meta: "Leaf, name contains a direction override",
    state: "warning",
  },
  {
    id: "ml-dsa",
    role: "intermediate",
    name: "PQC Test CA",
    meta: "Intermediate, ML-DSA-65",
    state: "unverifiable",
  },
  {
    id: "csr",
    role: "csr",
    name: "api.example.com",
    meta: "CSR, signature valid",
    state: "ok",
  },
  {
    id: "key",
    role: "key",
    name: "Private key",
    meta: "EC P-256, matches no certificate",
    state: "privateKey",
  },
  {
    id: "root",
    role: "placeholder",
    name: "Example Corp Root CA R1",
    meta: "Missing, expected issuer",
    state: "placeholder",
  },
];

interface ComparisonRow {
  readonly field: string;
  readonly csr: ReactNode;
  readonly certificate: ReactNode;
  readonly result: ReactNode;
}

const comparison: readonly ComparisonRow[] = [
  {
    field: "Public key",
    csr: "EC P-256",
    certificate: "EC P-256",
    result: <StatusMark state="ok" label="Same key" />,
  },
  {
    field: "Subject",
    csr: "CN=api.example.com, O=Example Corp",
    certificate: "CN=api.example.com",
    result: <StatusMark state="info" label="Changed by the CA" />,
  },
  {
    field: "SAN",
    csr: "api.example.com, api-internal.example.com",
    certificate: "api.example.com",
    result: (
      <StatusMark state="warning" label="api-internal.example.com missing" />
    ),
  },
];

export function ListsPage() {
  const [selected, setSelected] = useState<string | null>("leaf");
  return (
    <div className={styles.stack}>
      <Demo
        title="Object list"
        note="Single selection; arrow keys move it. Includes a very long name, a direction override and every role."
      >
        <div className={styles.sidebarStage}>
          <ObjectList
            aria-label="Objects"
            items={listItems}
            selected={selected}
            onSelect={setSelected}
          />
        </div>
      </Demo>
      <Demo title="Table" note="Semantic table, e.g. the CSR comparison." wide>
        <Table
          caption="CSR compared with certificate"
          columns={[
            {
              id: "field",
              header: "Field",
              rowHeader: true,
              cell: (row: ComparisonRow) => row.field,
            },
            { id: "csr", header: "CSR", cell: (row) => row.csr },
            {
              id: "certificate",
              header: "Certificate",
              cell: (row) => row.certificate,
            },
            { id: "result", header: "Result", cell: (row) => row.result },
          ]}
          rows={comparison}
          rowKey={(row) => row.field}
        />
      </Demo>
    </div>
  );
}

/* ------------------------------------------------------------------- values */

const opensslCommand =
  "openssl s_client -connect example.com:443 -servername example.com -showcerts </dev/null";

export function ValuesPage() {
  return (
    <div className={styles.stack}>
      <Demo title="Role badges">
        <div className={styles.row}>
          <RoleBadge role="root" />
          <RoleBadge role="intermediate" />
          <RoleBadge role="leaf" />
          <RoleBadge role="csr" />
          <RoleBadge role="key" />
          <RoleBadge role="placeholder" />
        </div>
      </Demo>
      <Demo
        title="Identifiers"
        note="Byte pairs in even lines, selectable as a whole, with copy."
      >
        <div className={styles.inspectorStage}>
          <SerialNumber
            label="Serial number"
            hex="244F3A4855E87D3D93FD1FE7E54F382A"
          />
          <HexValue
            label="SHA-256 fingerprint"
            value="AEE2FDD604A46FCD5DF04E00A0EE6B559A9BC023EF252F48B655825857BDB300"
          />
          <HexValue
            label="SHA-1 fingerprint"
            value="1D4075883F2020D187886CB7A1DDD7811F8947A7"
          />
        </div>
      </Demo>
      <Demo
        title="Copy"
        note="Copies a value and confirms it in place for a moment; a failure shows a cross. Both are announced to screen readers. Identifiers carry it built in."
      >
        <div className={styles.column}>
          <div className={csr.block}>
            <pre aria-label="Command" tabIndex={0} className={csr.command}>
              {opensslCommand}
            </pre>
            <CopyButton value={opensslCommand} what="command" />
          </div>
          <div className={styles.row}>
            <span>Copy on its own</span>
            <CopyButton value="api.example.com" what="host name" />
          </div>
        </div>
      </Demo>
      <Demo
        title="Names and dates"
        note="RDNs in certificate order; untrusted values pass through the unsafe-character check."
      >
        <div className={styles.inspectorStage}>
          <Section title="Subject">
            <DistinguishedName
              rdns={[
                { type: "CN", value: "Müller & Söhne GmbH – Zentrale" },
                { type: "O", value: "株式会社サンプル" },
                { type: "OU", value: "Ops\u0000Team" },
                { type: "C", value: "DE" },
              ]}
            />
          </Section>
          <Section title="Validity">
            <Fields
              fields={[
                {
                  label: "Not before",
                  value: (
                    <DateTimeValue
                      value="2026-09-20T09:14:00Z"
                      checkTime="2026-12-07T10:00:00Z"
                    />
                  ),
                },
                {
                  label: "Not after",
                  value: (
                    <DateTimeValue
                      value="2026-12-19T09:14:00Z"
                      checkTime="2026-12-07T10:00:00Z"
                    />
                  ),
                },
              ]}
            />
          </Section>
        </div>
      </Demo>
      <Demo
        title="Untrusted text"
        note="Control, direction and invisible characters appear as marks and are never applied."
      >
        <ul className={styles.plainList}>
          <li>
            <UnsafeText value={"invoice‮fdp.exe"} />
          </li>
          <li>
            <UnsafeText value={"admin​.example.com"} />
          </li>
          <li>
            <UnsafeText value={"line one\nline two"} />
          </li>
          <li>
            <UnsafeText value="Ελληνικά, עברית, العربية, 中文" />
          </li>
        </ul>
      </Demo>
    </div>
  );
}
