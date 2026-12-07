// SPDX-License-Identifier: Apache-2.0
/**
 * Mockups of the input views (S2): first start, input with recognition
 * summary, inventory with validity traffic light.
 */
import {
  CalendarBlankIcon,
  FileTextIcon,
  LockSimpleIcon,
  PlusIcon,
  TrayArrowDownIcon,
} from "@phosphor-icons/react";
import { useState } from "react";
import { Button } from "react-aria-components";
import controls from "../../src/components/controls.module.css";
import { Notice } from "../../src/components/Notice.tsx";
import { ObjectList } from "../../src/components/ObjectList.tsx";
import { Panel } from "../../src/components/Panel.tsx";
import { SegmentedControl } from "../../src/components/SegmentedControl.tsx";
import { EmptyState } from "../../src/components/StateMessage.tsx";
import { StatusMark } from "../../src/components/status/StatusMark.tsx";
import { formatDate } from "../../src/components/format/date.ts";
import {
  checkTime,
  inputFindings,
  inventory,
  type InventoryEntry,
} from "../fixtures/scenarios.ts";
import type { MockCertificate, MockFinding } from "../fixtures/types.ts";
import { leaf } from "../fixtures/vaultRotation.ts";
import { CertificateDetails } from "../kit/CertificateDetails.tsx";
import { useBilingual, type Bilingual } from "../kit/copy.ts";
import { FindingsList } from "../kit/FindingsList.tsx";
import { InputCard } from "../kit/InputCard.tsx";
import { Screen } from "../kit/Screen.tsx";
import {
  Spine,
  SpineEdge,
  SpineNode,
} from "../../src/components/chain/Spine.tsx";
import { inventoryItem } from "../kit/validity.ts";
import { VaultChain } from "./ReferenceScreen.tsx";
import styles from "./screens.module.css";

const copy: Bilingual<
  | "inventory"
  | "chain"
  | "details"
  | "addInput"
  | "removeInput"
  | "dropTitle"
  | "dropBody"
  | "chooseFiles"
  | "orPaste"
  | "pastePlaceholder"
  | "analyse"
  | "privacy"
  | "chainEmptyTitle"
  | "chainEmpty"
  | "detailsEmpty"
  | "pasted"
  | "pastedKind"
  | "pastedSummary"
  | "fragments"
  | "repairedTitle"
  | "repairedBody"
  | "keyTitle"
  | "keyBody"
  | "bundleKind"
  | "bundleSummary"
  | "unrecognisedTitle"
  | "unrecognisedBody"
  | "duplicate"
  | "objects"
  | "objectCount"
  | "inputs"
  | "checkTimeButton"
  | "sortBy"
  | "sortValidity"
  | "sortName"
  | "chainSummary"
  | "edgeValid"
  | "selfSigned"
> = {
  en: {
    inventory: "Inventory",
    chain: "Chain",
    details: "Details",
    addInput: "Add input",
    removeInput: "Remove input",
    dropTitle: "Drop files here",
    dropBody:
      "Certificates, CSRs, keys and bundles in PEM, DER, Base64 or PKCS#7, or a Vault response.",
    chooseFiles: "Choose files",
    orPaste: "Or paste text",
    pastePlaceholder: "-----BEGIN CERTIFICATE----- or Vault output",
    analyse: "Analyse",
    privacy:
      "Everything stays in this tab. Nothing is uploaded, nothing is stored.",
    chainEmptyTitle: "No chain yet",
    chainEmpty:
      "Once certificates are loaded, the chain from root to leaf appears here.",
    detailsEmpty: "Select an object to see all of its fields.",
    pasted: "Pasted text",
    pastedKind: "Vault CLI table, 5 fields",
    pastedSummary: "1 certificate, 2 CA certificates, 1 private key",
    fragments: "Fragments",
    repairedTitle: "Repaired",
    repairedBody: "Line breaks restored in 3 blocks.",
    keyTitle: "Private key loaded",
    keyBody:
      "Used only to match certificates. It stays in the analysis worker and is never shown or exported.",
    bundleKind: "PEM bundle, 71 lines",
    bundleSummary: "3 certificates, 1 block not recognised",
    unrecognisedTitle: "1 block not recognised",
    unrecognisedBody: "Lines 64–71 start with “Bag Attributes”.",
    duplicate: "Same as issuing_ca",
    objects: "Objects",
    objectCount: "{count} objects",
    inputs: "Inputs",
    checkTimeButton: "Check at {date}",
    sortBy: "Sort by",
    sortValidity: "Validity",
    sortName: "Name",
    chainSummary: "1 path, complete",
    edgeValid: "Signature valid",
    selfSigned: "Self-signed, signature valid",
  },
  de: {
    inventory: "Bestand",
    chain: "Chain",
    details: "Details",
    addInput: "Eingabe hinzufügen",
    removeInput: "Eingabe entfernen",
    dropTitle: "Dateien hier ablegen",
    dropBody:
      "Zertifikate, CSRs, Keys und Bundles als PEM, DER, Base64 oder PKCS#7, oder eine Vault-Antwort.",
    chooseFiles: "Dateien auswählen",
    orPaste: "Oder Text einfügen",
    pastePlaceholder: "-----BEGIN CERTIFICATE----- oder Vault-Ausgabe",
    analyse: "Analysieren",
    privacy:
      "Alles bleibt in diesem Tab. Nichts wird hochgeladen, nichts gespeichert.",
    chainEmptyTitle: "Noch keine Chain",
    chainEmpty:
      "Sobald Zertifikate geladen sind, erscheint hier die Chain von der Root bis zum Leaf.",
    detailsEmpty: "Wähle ein Objekt aus, um alle Felder zu sehen.",
    pasted: "Eingefügter Text",
    pastedKind: "Vault-CLI-Tabelle, 5 Felder",
    pastedSummary: "1 Zertifikat, 2 CA-Zertifikate, 1 Private Key",
    fragments: "Fragmente",
    repairedTitle: "Repariert",
    repairedBody: "Zeilenumbrüche in 3 Blöcken wiederhergestellt.",
    keyTitle: "Private Key geladen",
    keyBody:
      "Wird nur für den Abgleich genutzt. Er bleibt im Analyse-Worker und wird nie angezeigt oder exportiert.",
    bundleKind: "PEM-Bundle, 71 Zeilen",
    bundleSummary: "3 Zertifikate, 1 Block nicht erkannt",
    unrecognisedTitle: "1 Block nicht erkannt",
    unrecognisedBody: "Die Zeilen 64–71 beginnen mit „Bag Attributes“.",
    duplicate: "Gleich wie issuing_ca",
    objects: "Objekte",
    objectCount: "{count} Objekte",
    inputs: "Eingaben",
    checkTimeButton: "Prüfen am {date}",
    sortBy: "Sortieren nach",
    sortValidity: "Laufzeit",
    sortName: "Name",
    chainSummary: "1 Pfad, vollständig",
    edgeValid: "Signatur gültig",
    selfSigned: "Selbstsigniert, Signatur gültig",
  },
};

/* ---------------------------------------------------------- 01 first start */

export function FirstStartScreen() {
  const { c } = useBilingual(copy);
  return (
    <Screen>
      <Panel area="input" tone="window" title={c("inventory")}>
        <div className={styles.inventory}>
          <div className={styles.dropzone}>
            <TrayArrowDownIcon className={styles.dropIcon} aria-hidden />
            <p className={styles.dropTitle}>{c("dropTitle")}</p>
            <p className={styles.dropBody}>{c("dropBody")}</p>
            <Button className={controls.button}>{c("chooseFiles")}</Button>
          </div>
          <label className={styles.pasteLabel} htmlFor="paste">
            {c("orPaste")}
          </label>
          <textarea
            id="paste"
            className={styles.paste}
            placeholder={c("pastePlaceholder")}
            rows={5}
          />
          <div className={styles.pasteActions}>
            <Button className={controls.primary} isDisabled>
              {c("analyse")}
            </Button>
          </div>
          <p className={styles.privacy}>
            <LockSimpleIcon aria-hidden />
            {c("privacy")}
          </p>
        </div>
      </Panel>
      <Panel area="graph" title={c("chain")}>
        <EmptyState title={c("chainEmptyTitle")}>{c("chainEmpty")}</EmptyState>
      </Panel>
      <Panel area="details" title={c("details")}>
        <EmptyState>{c("detailsEmpty")}</EmptyState>
      </Panel>
      <FindingsList findings={[]} checkTime={checkTime} />
    </Screen>
  );
}

/* ----------------------------------------------- 02 input with summary */

export function InputScreen() {
  const { c } = useBilingual(copy);
  const [selection, setSelection] = useState<string>("leaf");
  return (
    <Screen>
      <Panel
        area="input"
        tone="window"
        title={c("inventory")}
        tools={<AddInput label={c("addInput")} />}
      >
        <div className={styles.inventory}>
          <InputCard
            source="paste"
            name={c("pasted")}
            kind={c("pastedKind")}
            summary={c("pastedSummary")}
            removeLabel={c("removeInput")}
            fragmentsLabel={c("fragments")}
            fragments={[
              {
                role: "leaf",
                label: "api.example.com",
                location: "certificate",
              },
              {
                role: "intermediate",
                label: "Example Corp Issuing CA 1",
                location: "issuing_ca",
              },
              {
                role: "intermediate",
                label: "Example Corp Issuing CA 2",
                location: "ca_chain[0]",
              },
              {
                role: "intermediate",
                label: "Example Corp Issuing CA 1",
                location: "ca_chain[1]",
                state: "info",
                stateLabel: c("duplicate"),
              },
              {
                role: "key",
                label: "EC P-256",
                location: "private_key",
                state: "privateKey",
              },
            ]}
          >
            <Notice state="info" title={c("repairedTitle")}>
              {c("repairedBody")}
            </Notice>
            <Notice state="privateKey" title={c("keyTitle")}>
              {c("keyBody")}
            </Notice>
          </InputCard>
          <InputCard
            source="file"
            name="bundle.pem"
            kind={c("bundleKind")}
            summary={c("bundleSummary")}
            removeLabel={c("removeInput")}
          >
            <Notice state="warning" title={c("unrecognisedTitle")}>
              {c("unrecognisedBody")}
            </Notice>
          </InputCard>
        </div>
      </Panel>
      <Panel area="graph" title={c("chain")}>
        <VaultChain
          selection={selection}
          onSelect={(id) => {
            setSelection(id);
          }}
        />
      </Panel>
      <Panel area="details" title={c("details")}>
        <CertificateDetails certificate={leaf} checkTime={checkTime} />
      </Panel>
      <FindingsList
        findings={inputFindings}
        checkTime={checkTime}
        expanded="i1"
      />
    </Screen>
  );
}

function AddInput({ label }: { readonly label: string }) {
  return (
    <Button className={controls.quiet}>
      <PlusIcon weight="bold" aria-hidden />
      {label}
    </Button>
  );
}

/* ------------------------------------------- 03 inventory with traffic light */

const issuerOf: Readonly<Record<string, string>> = {
  root: "Example Corp Root CA R1",
  ca1: "Example Corp Root CA R1",
  ca2: "Example Corp Root CA R1",
};

function certificateOf(entry: InventoryEntry): MockCertificate {
  const issuer = issuerOf[entry.id] ?? "Example Corp Issuing CA 2";
  const end = new Date(entry.notAfter).getTime();
  const now = new Date(checkTime).getTime();
  return {
    ...leaf,
    id: entry.id,
    role: entry.role,
    commonName: entry.name,
    subject: {
      rdns: [
        ["CN", entry.name],
        ["O", "Example Corp"],
        ["C", "DE"],
      ],
    },
    issuer: {
      rdns: [
        ["CN", issuer],
        ["O", "Example Corp"],
        ["C", "DE"],
      ],
    },
    sans: entry.role === "leaf" ? [{ type: "dns", value: entry.name }] : [],
    validity: { notBefore: entry.notBefore, notAfter: entry.notAfter },
    status:
      end < now
        ? "error"
        : end - now < 30 * 24 * 3600 * 1000
          ? "expiring"
          : "ok",
  };
}

const inventoryFindings: readonly MockFinding[] = [
  {
    id: "v1",
    code: "VALIDITY.EXPIRED",
    severity: "error",
    title: { en: "Certificate expired", de: "Zertifikat abgelaufen" },
    subject: "gateway.prod.example.com",
    what: {
      en: "gateway.prod.example.com expired on 4 Dec 2026, 3 days before the check time.",
      de: "gateway.prod.example.com ist am 04.12.2026 abgelaufen, 3 Tage vor dem Prüfzeitpunkt.",
    },
    why: {
      en: "Clients reject the certificate; connections to the gateway fail.",
      de: "Clients lehnen das Zertifikat ab; Verbindungen zum Gateway schlagen fehl.",
    },
    fix: {
      en: "Issue a new certificate and deploy it; check why the renewal did not run.",
      de: "Neues Zertifikat ausstellen und ausrollen; prüfen, warum die Erneuerung nicht lief.",
    },
    source: "RFC 5280, 4.1.2.5",
  },
  {
    id: "v2",
    code: "VALIDITY.NOT_YET_VALID",
    severity: "error",
    title: {
      en: "Certificate not yet valid",
      de: "Zertifikat noch nicht gültig",
    },
    subject: "staging.example.com",
    what: { en: "", de: "" },
    why: { en: "", de: "" },
    fix: { en: "", de: "" },
  },
  {
    id: "v3",
    code: "VALIDITY.EXPIRES_SOON",
    severity: "warning",
    title: {
      en: "Certificate expires in 12 days",
      de: "Zertifikat läuft in 12 Tagen ab",
    },
    subject: "api.example.com",
    what: { en: "", de: "" },
    why: { en: "", de: "" },
    fix: { en: "", de: "" },
  },
  {
    id: "v4",
    code: "VALIDITY.EXPIRES_SOON",
    severity: "warning",
    title: {
      en: "Certificate expires in 23 days",
      de: "Zertifikat läuft in 23 Tagen ab",
    },
    subject: "metrics.example.com",
    what: { en: "", de: "" },
    why: { en: "", de: "" },
    fix: { en: "", de: "" },
  },
];

export function InventoryScreen() {
  const { c, locale } = useBilingual(copy);
  const [sort, setSort] = useState<"validity" | "name">("validity");
  const [selection, setSelection] = useState<string>("gateway");
  const items = inventory.map((entry) =>
    inventoryItem(entry, checkTime, locale),
  );
  const rank = { error: 0, expiring: 1, ok: 2 } as Readonly<
    Record<string, number>
  >;
  const sorted = [...items].sort((a, b) =>
    sort === "name"
      ? a.name.localeCompare(b.name)
      : (rank[a.state] ?? 3) - (rank[b.state] ?? 3),
  );
  const selected =
    inventory.find((entry) => entry.id === selection) ?? inventory[3];
  return (
    <Screen>
      <Panel
        area="input"
        tone="window"
        title={c("inventory")}
        detail={c("objectCount", { count: String(inventory.length) })}
        tools={<AddInput label={c("addInput")} />}
      >
        <div className={styles.inventory}>
          <h3 className={styles.listTitleFirst}>{c("inputs")}</h3>
          <ul className={styles.inputRows}>
            {[
              ["vault-issue.json", "4"],
              ["prod-bundle.pem", "5"],
              ["staging.crt", "1"],
            ].map(([name, count]) => (
              <li key={name} className={styles.inputRow}>
                <FileTextIcon aria-hidden />
                <span>{name}</span>
                <span className={styles.count}>{count}</span>
              </li>
            ))}
          </ul>
          <div className={styles.listHead}>
            <h3 className={styles.listTitleInline}>{c("objects")}</h3>
            <SegmentedControl
              size="small"
              aria-label={c("sortBy")}
              items={[
                { id: "validity", label: c("sortValidity") },
                { id: "name", label: c("sortName") },
              ]}
              selected={sort}
              onChange={setSort}
            />
          </div>
          <ObjectList
            aria-label={c("objects")}
            items={sorted}
            selected={selection}
            onSelect={setSelection}
          />
          <Button className={styles.checkTimeButton}>
            <CalendarBlankIcon aria-hidden />
            {c("checkTimeButton", { date: formatDate(checkTime, locale) })}
          </Button>
        </div>
      </Panel>
      <Panel area="graph" title={c("chain")} detail={c("chainSummary")}>
        <div className={styles.canvas}>
          <Spine>
            <SpineNode
              marker="ok"
              lineAbove="none"
              name="Example Corp Root CA R1"
              meta="Root, ECDSA P-384"
            />
            <SpineEdge>
              <StatusMark state="ok" label={c("edgeValid")} />
            </SpineEdge>
            <SpineNode
              marker="ok"
              name="Example Corp Issuing CA 2"
              meta="Intermediate, ECDSA P-384"
            />
            <SpineEdge>
              <StatusMark state="ok" label={c("edgeValid")} />
            </SpineEdge>
            <SpineNode
              marker={selected?.id === "gateway" ? "expired" : "ok"}
              emphasis="leaf"
              lineBelow="none"
              selected
              name={selected?.name ?? ""}
              meta={sorted.find((item) => item.id === selected?.id)?.meta ?? ""}
            />
          </Spine>
        </div>
      </Panel>
      <Panel area="details" title={c("details")}>
        {selected !== undefined && (
          <CertificateDetails
            certificate={certificateOf(selected)}
            checkTime={checkTime}
          />
        )}
      </Panel>
      <FindingsList
        findings={inventoryFindings}
        checkTime={checkTime}
        expanded="v1"
        related={selection === "gateway" ? ["v1"] : []}
      />
    </Screen>
  );
}
