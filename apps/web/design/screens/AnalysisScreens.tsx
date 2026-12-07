// SPDX-License-Identifier: Apache-2.0
/**
 * Mockups of the analysis views (S3–S6): details, chain with two paths,
 * findings, CSR comparison, worker error and extreme data.
 */
import { ArrowDownIcon, PlusIcon } from "@phosphor-icons/react";
import { useState, type ReactNode } from "react";
import { Button } from "react-aria-components";
import controls from "../../src/components/controls.module.css";
import { RoleIcon } from "../../src/components/icons/RoleIcon.tsx";
import { Notice } from "../../src/components/Notice.tsx";
import { ObjectList } from "../../src/components/ObjectList.tsx";
import { Panel } from "../../src/components/Panel.tsx";
import { EmptyState } from "../../src/components/StateMessage.tsx";
import { StatusMark } from "../../src/components/status/StatusMark.tsx";
import { Table } from "../../src/components/Table.tsx";
import { Tabs } from "../../src/components/Tabs.tsx";
import {
  formatDate,
  formatRelative,
} from "../../src/components/format/date.ts";
import { UnsafeText } from "../../src/components/values/UnsafeText.tsx";
import {
  checkTime,
  comparison,
  comparisonFindings,
  crossFindings,
  extremeLeaf,
  inputFindings,
  legacyRoot,
  manyLeaves,
  rootX2,
  rootX2Cross,
  shopLeaf,
  trustE7,
  type ComparisonRow,
} from "../fixtures/scenarios.ts";
import type { MockCertificate, MockFinding } from "../fixtures/types.ts";
import { findings as vaultFindings, leaf } from "../fixtures/vaultRotation.ts";
import { CertificateDetails } from "../kit/CertificateDetails.tsx";
import { useBilingual, type Bilingual } from "../kit/copy.ts";
import { FindingsList } from "../kit/FindingsList.tsx";
import { Screen } from "../kit/Screen.tsx";
import {
  Spine,
  SpineAside,
  SpineAsideObject,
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
  | "comparison"
  | "views"
  | "addInput"
  | "objects"
  | "objectCount"
  | "edgeValid"
  | "selfSigned"
  | "preferred"
  | "secondPath"
  | "alsoIssues"
  | "pathsSummary"
  | "chainSummary"
  | "sameKey"
  | "csrName"
  | "field"
  | "csr"
  | "certificate"
  | "result"
  | "comparisonCaption"
  | "workerTitle"
  | "workerBody"
  | "dismiss"
  | "clearedTitle"
  | "cleared"
  | "chainEmpty"
  | "detailsEmpty"
  | "validUntil"
  | "expired"
> = {
  en: {
    inventory: "Inventory",
    chain: "Chain",
    details: "Details",
    comparison: "Comparison",
    views: "Object views",
    addInput: "Add input",
    objects: "Objects",
    objectCount: "{count} objects",
    edgeValid: "Signature valid",
    selfSigned: "Self-signed, signature valid",
    preferred: "Preferred path",
    secondPath: "Second path",
    alsoIssues: "also issues Example Trust E7",
    pathsSummary: "2 paths, preferred path marked",
    chainSummary: "1 path, complete",
    sameKey: "same key",
    csrName: "CSR api.example.com",
    field: "Field",
    csr: "CSR",
    certificate: "Certificate",
    result: "Result",
    comparisonCaption: "CSR compared with certificate",
    workerTitle:
      "The analysis of “legacy-bundle.p7b” was stopped after 10 seconds",
    workerBody:
      "The inventory has been cleared; please add the other inputs again. The file may be damaged or much larger than it looks.",
    dismiss: "Dismiss",
    clearedTitle: "Inventory cleared",
    cleared: "Add the inputs again, without the one that stopped the analysis.",
    chainEmpty:
      "Once certificates are loaded, the chain from root to leaf appears here.",
    detailsEmpty: "Select an object to see all of its fields.",
    validUntil: "valid until {date}",
    expired: "expired {relative}",
  },
  de: {
    inventory: "Bestand",
    chain: "Chain",
    details: "Details",
    comparison: "Abgleich",
    views: "Ansichten des Objekts",
    addInput: "Eingabe hinzufügen",
    objects: "Objekte",
    objectCount: "{count} Objekte",
    edgeValid: "Signatur gültig",
    selfSigned: "Selbstsigniert, Signatur gültig",
    preferred: "Bevorzugter Pfad",
    secondPath: "Zweiter Pfad",
    alsoIssues: "stellt ebenfalls Example Trust E7 aus",
    pathsSummary: "2 Pfade, bevorzugter Pfad markiert",
    chainSummary: "1 Pfad, vollständig",
    sameKey: "gleicher Key",
    csrName: "CSR api.example.com",
    field: "Feld",
    csr: "CSR",
    certificate: "Zertifikat",
    result: "Ergebnis",
    comparisonCaption: "CSR im Vergleich mit dem Zertifikat",
    workerTitle:
      "Die Analyse von „legacy-bundle.p7b“ wurde nach 10 Sekunden abgebrochen",
    workerBody:
      "Der Bestand wurde geleert; bitte füge die übrigen Eingaben erneut hinzu. Die Datei ist womöglich beschädigt oder viel größer, als sie aussieht.",
    dismiss: "Ausblenden",
    clearedTitle: "Bestand geleert",
    cleared:
      "Füge die Eingaben erneut hinzu, ohne die, an der die Analyse abgebrochen ist.",
    chainEmpty:
      "Sobald Zertifikate geladen sind, erscheint hier die Chain von der Root bis zum Leaf.",
    detailsEmpty: "Wähle ein Objekt aus, um alle Felder zu sehen.",
    validUntil: "gültig bis {date}",
    expired: "abgelaufen {relative}",
  },
};

function AddInput() {
  const { c } = useBilingual(copy);
  return (
    <Button className={controls.quiet}>
      <PlusIcon weight="bold" aria-hidden />
      {c("addInput")}
    </Button>
  );
}

function SimpleInventory({
  items,
  selected,
  onSelect,
}: {
  readonly items: readonly {
    id: string;
    certificate: MockCertificate;
    meta: string;
  }[];
  readonly selected: string;
  readonly onSelect: (id: string) => void;
}) {
  const { c } = useBilingual(copy);
  return (
    <Panel
      area="input"
      tone="window"
      title={c("inventory")}
      detail={c("objectCount", { count: String(items.length) })}
      tools={<AddInput />}
    >
      <div className={styles.inventory}>
        <ObjectList
          aria-label={c("objects")}
          selected={selected}
          onSelect={onSelect}
          items={items.map(({ id, certificate, meta }) => ({
            id,
            role: certificate.role,
            name: certificate.commonName,
            meta,
            state: certificate.status,
          }))}
        />
      </div>
    </Panel>
  );
}

/* ------------------------------------------- 04 details of a certificate */

export function DetailsScreen() {
  const { c, locale } = useBilingual(copy);
  const [selection, setSelection] = useState("shop");
  const items = [
    { id: "x2", certificate: rootX2, meta: `Root, ${rootX2.algorithm}` },
    {
      id: "e7",
      certificate: trustE7,
      meta: `Intermediate, ${trustE7.algorithm}`,
    },
    {
      id: "shop",
      certificate: shopLeaf,
      meta: `Leaf, ${c("validUntil", {
        date: formatDate(shopLeaf.validity.notAfter, locale),
      })}`,
    },
  ];
  const shown = items.find((item) => item.id === selection)?.certificate;
  return (
    <Screen layout="wideDetails">
      <SimpleInventory
        items={items}
        selected={selection}
        onSelect={setSelection}
      />
      <Panel area="graph" title={c("chain")} detail={c("chainSummary")}>
        <div className={styles.canvas}>
          <Spine>
            <SpineNode
              marker="ok"
              lineAbove="none"
              selected={selection === "x2"}
              onSelect={() => {
                setSelection("x2");
              }}
              name={rootX2.commonName}
              meta={`Root, ${rootX2.algorithm}`}
            />
            <SpineEdge>
              <StatusMark state="ok" label={c("edgeValid")} />
            </SpineEdge>
            <SpineNode
              marker="ok"
              selected={selection === "e7"}
              onSelect={() => {
                setSelection("e7");
              }}
              name={trustE7.commonName}
              meta={`Intermediate, ${trustE7.algorithm}`}
            />
            <SpineEdge>
              <StatusMark state="ok" label={c("edgeValid")} />
            </SpineEdge>
            <SpineNode
              marker="ok"
              emphasis="leaf"
              lineBelow="none"
              selected={selection === "shop"}
              onSelect={() => {
                setSelection("shop");
              }}
              name={shopLeaf.commonName}
              meta={`Leaf, ${shopLeaf.algorithm}`}
            />
          </Spine>
        </div>
      </Panel>
      <Panel area="details" title={c("details")}>
        {shown !== undefined && (
          <CertificateDetails certificate={shown} checkTime={checkTime} />
        )}
      </Panel>
      <FindingsList
        findings={[
          {
            id: "d1",
            code: "INPUT.EXTENSION_UNREADABLE",
            severity: "warning",
            title: {
              en: "An extension cannot be read",
              de: "Eine Erweiterung lässt sich nicht lesen",
            },
            subject: "shop.example.org, 1.3.6.1.4.1.55555.7.1",
            what: { en: "", de: "" },
            why: { en: "", de: "" },
            fix: { en: "", de: "" },
          },
        ]}
        checkTime={checkTime}
      />
    </Screen>
  );
}

/* -------------------------------------------- 05 chain with two paths */

export function ChainScreen() {
  const { c, locale } = useBilingual(copy);
  const [selection, setSelection] = useState("shop");
  const certificates: Readonly<Record<string, MockCertificate>> = {
    x2: rootX2,
    e7: trustE7,
    shop: shopLeaf,
    x2cross: rootX2Cross,
    legacy: legacyRoot,
  };
  const items = [
    { id: "x2", certificate: rootX2, meta: `Root, ${rootX2.algorithm}` },
    {
      id: "legacy",
      certificate: legacyRoot,
      meta: `Root, ${c("expired", {
        relative: formatRelative(
          legacyRoot.validity.notAfter,
          checkTime,
          locale,
        ),
      })}`,
    },
    {
      id: "x2cross",
      certificate: rootX2Cross,
      meta: "Intermediate, cross-signed by Legacy Root CA 2010",
    },
    {
      id: "e7",
      certificate: trustE7,
      meta: `Intermediate, ${trustE7.algorithm}`,
    },
    { id: "shop", certificate: shopLeaf, meta: `Leaf, ${shopLeaf.algorithm}` },
  ];
  const select = (id: string) => () => {
    setSelection(id);
  };
  return (
    <Screen>
      <SimpleInventory
        items={items}
        selected={selection}
        onSelect={setSelection}
      />
      <Panel area="graph" title={c("chain")} detail={c("pathsSummary")}>
        <div className={styles.canvas}>
          <Spine label={c("preferred")}>
            <SpineNode
              marker="ok"
              lineAbove="none"
              selected={selection === "x2"}
              onSelect={select("x2")}
              name={
                <>
                  {rootX2.commonName}
                  <StatusMark
                    state="ok"
                    variant="badge"
                    label={c("preferred")}
                  />
                </>
              }
              meta={`Root, ${rootX2.algorithm}, ${c("selfSigned").toLowerCase()}`}
            />
            <SpineEdge>
              <StatusMark state="ok" label={c("edgeValid")} />
            </SpineEdge>
            <SpineNode
              marker="ok"
              selected={selection === "e7"}
              onSelect={select("e7")}
              name={trustE7.commonName}
              meta={`Intermediate, ${trustE7.algorithm}`}
              aside={
                <SpineAside label={c("secondPath")}>
                  <Spine size="compact" label={c("secondPath")}>
                    <SpineNode
                      marker="expired"
                      lineAbove="none"
                      selected={selection === "legacy"}
                      onSelect={select("legacy")}
                      name={legacyRoot.commonName}
                      meta={
                        <StatusMark
                          state="error"
                          label={c("expired", {
                            relative: formatRelative(
                              legacyRoot.validity.notAfter,
                              checkTime,
                              locale,
                            ),
                          })}
                        />
                      }
                    />
                    <SpineEdge>
                      <StatusMark state="ok" label={c("edgeValid")} />
                    </SpineEdge>
                    <SpineNode
                      marker="ok"
                      lineBelow="none"
                      selected={selection === "x2cross"}
                      onSelect={select("x2cross")}
                      name={rootX2Cross.commonName}
                      meta="cross-signed"
                    />
                  </Spine>
                  <span className={styles.branchNote}>
                    <ArrowDownIcon aria-hidden />
                    {c("alsoIssues")}
                  </span>
                </SpineAside>
              }
            />
            <SpineEdge>
              <StatusMark state="ok" label={c("edgeValid")} />
            </SpineEdge>
            <SpineNode
              marker="ok"
              emphasis="leaf"
              lineBelow="none"
              selected={selection === "shop"}
              onSelect={select("shop")}
              name={shopLeaf.commonName}
              meta={`Leaf, ${shopLeaf.algorithm}`}
            />
          </Spine>
        </div>
      </Panel>
      <Panel area="details" title={c("details")}>
        <CertificateDetails
          certificate={certificates[selection] ?? shopLeaf}
          checkTime={checkTime}
        />
      </Panel>
      <FindingsList
        findings={crossFindings}
        checkTime={checkTime}
        expanded="c1"
      />
    </Screen>
  );
}

/* ------------------------------------------------------ 06 findings list */

export function FindingsScreen() {
  const [selection, setSelection] = useState<string>("leaf");
  const all: readonly MockFinding[] = [
    ...vaultFindings,
    ...crossFindings.slice(0, 1),
    ...inputFindings.filter((finding) => finding.code !== "INPUT.PRIVATE_KEY"),
  ];
  const { c } = useBilingual(copy);
  return (
    <Screen layout="tallFindings">
      <SimpleInventory
        items={[
          {
            id: "ca2",
            certificate: {
              ...leaf,
              role: "intermediate",
              commonName: "Example Corp Issuing CA 2",
              status: "ok",
            },
            meta: "Intermediate, ECDSA P-384",
          },
          {
            id: "ca1",
            certificate: {
              ...leaf,
              role: "intermediate",
              commonName: "Example Corp Issuing CA 1",
              status: "info",
            },
            meta: "Intermediate, in no path",
          },
          { id: "leaf", certificate: leaf, meta: "Leaf, ECDSA P-256" },
        ]}
        selected={selection}
        onSelect={setSelection}
      />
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
        findings={all}
        checkTime={checkTime}
        expanded="f1"
        related={["f1", "f2"]}
      />
    </Screen>
  );
}

/* ----------------------------------------------------- 07 CSR comparison */

const resultState = {
  same: "ok",
  missing: "warning",
  added: "info",
  changed: "info",
} as const;

function Values({ values }: { readonly values: readonly string[] }): ReactNode {
  return (
    <ul className={styles.cellList}>
      {values.map((value) => (
        <li key={value}>
          <UnsafeText value={value} />
        </li>
      ))}
    </ul>
  );
}

export function ComparisonScreen() {
  const { c, locale } = useBilingual(copy);
  const [selection, setSelection] = useState("csr");
  const csr: MockCertificate = {
    ...leaf,
    id: "csr",
    role: "csr",
    status: "ok",
  };
  return (
    <Screen layout="comparison">
      <SimpleInventory
        items={[
          {
            id: "ca2",
            certificate: {
              ...leaf,
              role: "intermediate",
              commonName: "Example Corp Issuing CA 2",
              status: "ok",
            },
            meta: "Intermediate, ECDSA P-384",
          },
          {
            id: "leaf",
            certificate: { ...leaf, status: "ok" },
            meta: "Leaf, ECDSA P-256",
          },
          { id: "csr", certificate: csr, meta: "CSR, signature valid" },
        ]}
        selected={selection}
        onSelect={setSelection}
      />
      <Panel area="graph" title={c("chain")} detail={c("chainSummary")}>
        <div className={styles.canvas}>
          <Spine>
            <SpineNode
              marker="ok"
              lineAbove="none"
              name="Example Corp Issuing CA 2"
              meta="Intermediate, ECDSA P-384"
              selected={selection === "ca2"}
              onSelect={() => {
                setSelection("ca2");
              }}
            />
            <SpineEdge>
              <StatusMark state="ok" label={c("edgeValid")} />
            </SpineEdge>
            <SpineNode
              marker="ok"
              emphasis="leaf"
              lineBelow="none"
              name="api.example.com"
              meta="Leaf, ECDSA P-256"
              selected={selection === "leaf"}
              onSelect={() => {
                setSelection("leaf");
              }}
              aside={
                <SpineAside label={c("sameKey")}>
                  <SpineAsideObject
                    selected={selection === "csr"}
                    onSelect={() => {
                      setSelection("csr");
                    }}
                  >
                    <RoleIcon role="csr" decorative />
                    {c("csrName")}
                  </SpineAsideObject>
                </SpineAside>
              }
            />
          </Spine>
        </div>
      </Panel>
      <Panel area="details" title={c("details")}>
        <Tabs
          aria-label={c("views")}
          selected="comparison"
          items={[
            {
              id: "details",
              label: c("details"),
              content: (
                <CertificateDetails certificate={leaf} checkTime={checkTime} />
              ),
            },
            {
              id: "comparison",
              label: c("comparison"),
              content: (
                <div className={styles.comparison}>
                  <Table
                    caption={c("comparisonCaption")}
                    columns={[
                      {
                        id: "field",
                        header: c("field"),
                        rowHeader: true,
                        cell: (row: ComparisonRow) => row.field,
                      },
                      {
                        id: "csr",
                        header: c("csr"),
                        cell: (row) => <Values values={row.csr} />,
                      },
                      {
                        id: "certificate",
                        header: c("certificate"),
                        cell: (row) => <Values values={row.certificate} />,
                      },
                      {
                        id: "result",
                        header: c("result"),
                        cell: (row) => (
                          <StatusMark
                            state={resultState[row.result]}
                            {...(row.note === undefined
                              ? {}
                              : { label: row.note[locale] })}
                          />
                        ),
                      },
                    ]}
                    rows={comparison}
                    rowKey={(row) => row.field}
                  />
                </div>
              ),
            },
          ]}
        />
      </Panel>
      <FindingsList
        findings={comparisonFindings}
        checkTime={checkTime}
        expanded="m1"
      />
    </Screen>
  );
}

/* --------------------------------------------------------- 08 worker error */

export function WorkerErrorScreen() {
  const { c } = useBilingual(copy);
  return (
    <Screen
      banner={
        <Notice
          state="error"
          role="alert"
          title={c("workerTitle")}
          action={<Button className={controls.button}>{c("dismiss")}</Button>}
        >
          {c("workerBody")}
        </Notice>
      }
    >
      <Panel
        area="input"
        tone="window"
        title={c("inventory")}
        tools={<AddInput />}
      >
        <EmptyState title={c("clearedTitle")}>{c("cleared")}</EmptyState>
      </Panel>
      <Panel area="graph" title={c("chain")}>
        <EmptyState>{c("chainEmpty")}</EmptyState>
      </Panel>
      <Panel area="details" title={c("details")}>
        <EmptyState>{c("detailsEmpty")}</EmptyState>
      </Panel>
      <FindingsList findings={[]} checkTime={checkTime} />
    </Screen>
  );
}

/* --------------------------------------------------------- 09 extreme data */

export function ExtremeScreen() {
  const { c, locale } = useBilingual(copy);
  const [selection, setSelection] = useState("leaf-7");
  const items = manyLeaves.map((entry) =>
    inventoryItem(entry, checkTime, locale),
  );
  const extremeFindings: readonly MockFinding[] = manyLeaves.flatMap(
    (entry, index): MockFinding[] => {
      const end = new Date(entry.notAfter).getTime();
      const now = new Date(checkTime).getTime();
      const days = Math.round((end - now) / 86_400_000);
      const base = {
        id: `x${String(index)}`,
        subject: entry.name,
        what: { en: "", de: "" },
        why: { en: "", de: "" },
        fix: { en: "", de: "" },
      };
      if (days < 0) {
        return [
          {
            ...base,
            code: "VALIDITY.EXPIRED",
            severity: "error",
            title: { en: "Certificate expired", de: "Zertifikat abgelaufen" },
          },
        ];
      }
      if (days < 30) {
        return [
          {
            ...base,
            code: "VALIDITY.EXPIRES_SOON",
            severity: "warning",
            title: {
              en: `Certificate expires in ${String(days)} days`,
              de: `Zertifikat läuft in ${String(days)} Tagen ab`,
            },
          },
        ];
      }
      return [];
    },
  );
  return (
    <Screen>
      <Panel
        area="input"
        tone="window"
        title={c("inventory")}
        detail={c("objectCount", { count: String(items.length + 2) })}
        tools={<AddInput />}
      >
        <div className={styles.inventory}>
          <ObjectList
            aria-label={c("objects")}
            items={items}
            selected={selection}
            onSelect={setSelection}
          />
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
              marker="ok"
              emphasis="leaf"
              lineBelow="none"
              selected
              name={<UnsafeText value={extremeLeaf.commonName} />}
              meta={`Leaf, ${extremeLeaf.algorithm}, 40 SANs`}
            />
          </Spine>
        </div>
      </Panel>
      <Panel area="details" title={c("details")}>
        <CertificateDetails certificate={extremeLeaf} checkTime={checkTime} />
      </Panel>
      <FindingsList findings={extremeFindings} checkTime={checkTime} />
    </Screen>
  );
}
