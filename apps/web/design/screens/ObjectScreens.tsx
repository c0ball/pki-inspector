// SPDX-License-Identifier: Apache-2.0
/**
 * Mockups of the CSR and key details (S-03-8): the same inventory, chain and
 * findings as the certificate details, with a CSR or a private key selected.
 * The chain shows them next to the leaf that uses the same key; matching
 * itself arrives in S4 and S6.
 */
import { PlusIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Button } from "react-aria-components";
import controls from "../../src/components/controls.module.css";
import { RoleIcon } from "../../src/components/icons/RoleIcon.tsx";
import { ObjectList } from "../../src/components/ObjectList.tsx";
import { Panel } from "../../src/components/Panel.tsx";
import { StatusMark } from "../../src/components/status/StatusMark.tsx";
import { apiCsr, apiKey } from "../fixtures/objects.ts";
import { checkTime, inputFindings } from "../fixtures/scenarios.ts";
import { leaf } from "../fixtures/vaultRotation.ts";
import { CertificateDetails } from "../kit/CertificateDetails.tsx";
import { useBilingual, type Bilingual } from "../kit/copy.ts";
import { CsrDetails } from "../kit/CsrDetails.tsx";
import { FindingsList } from "../kit/FindingsList.tsx";
import { KeyDetails } from "../kit/KeyDetails.tsx";
import { Screen } from "../kit/Screen.tsx";
import {
  Spine,
  SpineAside,
  SpineAsideObject,
  SpineEdge,
  SpineNode,
} from "../../src/components/chain/Spine.tsx";
import styles from "./screens.module.css";

const copy: Bilingual<
  | "inventory"
  | "objects"
  | "objectCount"
  | "addInput"
  | "chain"
  | "chainSummary"
  | "details"
  | "edgeValid"
  | "sameKey"
  | "intermediateMeta"
  | "leafMeta"
  | "csrMeta"
  | "keyMeta"
  | "csrName"
  | "keyName"
> = {
  en: {
    inventory: "Inventory",
    objects: "Objects",
    objectCount: "{count} objects",
    addInput: "Add input",
    chain: "Chain",
    chainSummary: "1 path, complete",
    details: "Details",
    edgeValid: "Signature valid",
    sameKey: "same key",
    intermediateMeta: "Intermediate, ECDSA P-384",
    leafMeta: "Leaf, expires in 12 days",
    csrMeta: "CSR, ECDSA P-256",
    keyMeta: "SEC1, imported",
    csrName: "CSR api.example.com",
    keyName: "Private key",
  },
  de: {
    inventory: "Bestand",
    objects: "Objekte",
    objectCount: "{count} Objekte",
    addInput: "Eingabe hinzufügen",
    chain: "Chain",
    chainSummary: "1 Pfad, vollständig",
    details: "Details",
    edgeValid: "Signatur gültig",
    sameKey: "gleicher Key",
    intermediateMeta: "Intermediate, ECDSA P-384",
    leafMeta: "Leaf, läuft in 12 Tagen ab",
    csrMeta: "CSR, ECDSA P-256",
    keyMeta: "SEC1, importiert",
    csrName: "CSR api.example.com",
    keyName: "Private Key",
  },
};

type Selection = "ca" | "leaf" | "csr" | "key";

function ObjectScreen({ initial }: { readonly initial: Selection }) {
  const { c } = useBilingual(copy);
  const [selection, setSelection] = useState<Selection>(initial);
  const select = (id: string): void => {
    setSelection(id as Selection);
  };
  const items = [
    {
      id: "ca",
      role: "intermediate",
      name: "Example Corp Issuing CA 2",
      meta: c("intermediateMeta"),
      state: "ok",
    },
    {
      id: "leaf",
      role: "leaf",
      name: leaf.commonName,
      meta: c("leafMeta"),
      state: "expiring",
    },
    {
      id: "csr",
      role: "csr",
      name: apiCsr.commonName,
      meta: c("csrMeta"),
      state: "ok",
    },
    {
      id: "key",
      role: "key",
      name: apiKey.name,
      meta: c("keyMeta"),
      state: "privateKey",
    },
  ] as const;
  return (
    <Screen layout="wideDetails">
      <Panel
        area="input"
        tone="window"
        title={c("inventory")}
        detail={c("objectCount", { count: String(items.length) })}
        tools={
          <Button className={controls.quiet}>
            <PlusIcon weight="bold" aria-hidden />
            {c("addInput")}
          </Button>
        }
      >
        <div className={styles.inventory}>
          <ObjectList
            aria-label={c("objects")}
            items={items}
            selected={selection}
            onSelect={select}
          />
        </div>
      </Panel>
      <Panel area="graph" title={c("chain")} detail={c("chainSummary")}>
        <div className={styles.canvas}>
          <Spine>
            <SpineNode
              marker="ok"
              lineAbove="none"
              name="Example Corp Issuing CA 2"
              meta={c("intermediateMeta")}
              selected={selection === "ca"}
              onSelect={() => {
                select("ca");
              }}
            />
            <SpineEdge>
              <StatusMark state="ok" label={c("edgeValid")} />
            </SpineEdge>
            <SpineNode
              marker="expiring"
              emphasis="leaf"
              lineBelow="none"
              name={leaf.commonName}
              meta={c("leafMeta")}
              selected={selection === "leaf"}
              onSelect={() => {
                select("leaf");
              }}
              aside={
                <SpineAside label={c("sameKey")}>
                  <SpineAsideObject
                    selected={selection === "csr"}
                    onSelect={() => {
                      select("csr");
                    }}
                  >
                    <RoleIcon role="csr" decorative />
                    {c("csrName")}
                  </SpineAsideObject>
                  <SpineAsideObject
                    selected={selection === "key"}
                    onSelect={() => {
                      select("key");
                    }}
                  >
                    <RoleIcon role="key" decorative />
                    {c("keyName")}
                  </SpineAsideObject>
                </SpineAside>
              }
            />
          </Spine>
        </div>
      </Panel>
      <Panel area="details" title={c("details")}>
        {selection === "csr" && <CsrDetails csr={apiCsr} />}
        {selection === "key" && <KeyDetails privateKey={apiKey} />}
        {selection === "leaf" && (
          <CertificateDetails certificate={leaf} checkTime={checkTime} />
        )}
        {selection === "ca" && (
          <CertificateDetails
            certificate={{
              ...leaf,
              role: "intermediate",
              commonName: "Example Corp Issuing CA 2",
              status: "ok",
            }}
            checkTime={checkTime}
          />
        )}
      </Panel>
      <FindingsList
        findings={inputFindings.filter(
          (finding) => finding.code === "INPUT.PRIVATE_KEY",
        )}
        checkTime={checkTime}
        expanded={null}
        related={selection === "key" ? ["i2"] : []}
      />
    </Screen>
  );
}

export function CsrDetailsScreen() {
  return <ObjectScreen initial="csr" />;
}

export function KeyDetailsScreen() {
  return <ObjectScreen initial="key" />;
}
