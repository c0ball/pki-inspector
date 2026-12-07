// SPDX-License-Identifier: Apache-2.0
/**
 * Reference screen of direction C (S-01b-5): a Vault response after a CA
 * rotation, with an error, warnings, a missing root and a selected leaf.
 */
import { ArrowSquareOutIcon, PlusIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Button } from "react-aria-components";
import controls from "../../src/components/controls.module.css";
import { RoleIcon } from "../../src/components/icons/RoleIcon.tsx";
import { Notice } from "../../src/components/Notice.tsx";
import { ObjectList } from "../../src/components/ObjectList.tsx";
import { Panel } from "../../src/components/Panel.tsx";
import { StatusMark } from "../../src/components/status/StatusMark.tsx";
import {
  formatDate,
  formatRelative,
} from "../../src/components/format/date.ts";
import {
  checkTime,
  findings,
  input,
  issuingCa1,
  issuingCa2,
  leaf,
  placeholderRoot,
  type MockCertificate,
} from "../fixtures/vaultRotation.ts";
import { CertificateDetails } from "../kit/CertificateDetails.tsx";
import { useBilingual } from "../kit/copy.ts";
import { FindingsList } from "../kit/FindingsList.tsx";
import { InputCard } from "../kit/InputCard.tsx";
import { Screen } from "../kit/Screen.tsx";
import {
  Spine,
  SpineAside,
  SpineAsideObject,
  SpineEdge,
  SpineNode,
  SpineUrl,
} from "../../src/components/chain/Spine.tsx";
import { referenceCopy } from "./referenceCopy.ts";
import styles from "./screens.module.css";

type Selection = "leaf" | "ca2" | "ca1" | "key" | "root";

function isSelection(value: string): value is Selection {
  return ["leaf", "ca2", "ca1", "key", "root"].includes(value);
}

const certificates: Readonly<Record<"leaf" | "ca2" | "ca1", MockCertificate>> =
  { leaf, ca2: issuingCa2, ca1: issuingCa1 };

export function ReferenceScreen() {
  const { c, locale } = useBilingual(referenceCopy);
  const [selection, setSelection] = useState<Selection>("leaf");
  const shown =
    selection === "leaf" || selection === "ca2" || selection === "ca1"
      ? certificates[selection]
      : leaf;
  return (
    <Screen>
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
        <div className={styles.inventory}>
          <InputCard
            source="file"
            name={input.name}
            kind={c("inputKind")}
            summary={c("inputSummary")}
            removeLabel={c("removeInput")}
          >
            <Notice state="privateKey" title={c("keyTitle")}>
              {c("keyBody")}
            </Notice>
          </InputCard>
          <h3 className={styles.listTitle}>{c("objects")}</h3>
          <ObjectList
            aria-label={c("objects")}
            selected={selection}
            onSelect={(id) => {
              if (isSelection(id)) {
                setSelection(id);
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

      <Panel area="graph" title={c("chain")} detail={c("chainSummary")}>
        <VaultChain selection={selection} onSelect={setSelection} />
      </Panel>

      <Panel area="details" title={c("details")}>
        <CertificateDetails certificate={shown} checkTime={checkTime} />
      </Panel>

      <FindingsList
        findings={findings}
        checkTime={checkTime}
        expanded="f1"
        related={selection === "leaf" ? ["f1", "f2"] : []}
      />
    </Screen>
  );
}

/** The chain of the Vault rotation scenario, shared by several mockups. */
export function VaultChain({
  selection,
  onSelect,
}: {
  readonly selection: string;
  readonly onSelect: (selection: Selection) => void;
}) {
  const { c, locale } = useBilingual(referenceCopy);
  const setSelection = onSelect;
  return (
    <div className={styles.canvas}>
      <Spine>
        <SpineNode
          marker="placeholder"
          emphasis="placeholder"
          lineAbove="none"
          lineBelow="dashed"
          selected={selection === "root"}
          onSelect={() => {
            setSelection("root");
          }}
          name={placeholderRoot.commonName}
          meta={
            <>
              <StatusMark state="placeholder" />
              {c("rootMissing")}{" "}
              <SpineUrl>
                {placeholderRoot.aia}
                <ArrowSquareOutIcon aria-hidden />
              </SpineUrl>
            </>
          }
        />
        <SpineEdge line="dashed">
          <StatusMark state="unverifiable" label={c("edgeUnchecked")} />
        </SpineEdge>
        <SpineNode
          marker="ok"
          selected={selection === "ca2"}
          onSelect={() => {
            setSelection("ca2");
          }}
          name={issuingCa2.commonName}
          meta={`Intermediate, ${issuingCa2.algorithm}, ${c("validUntil", {
            date: formatDate(issuingCa2.validity.notAfter, locale),
          })}`}
          aside={
            <SpineAside tone="error">
              <SpineAsideObject
                selected={selection === "ca1"}
                onSelect={() => {
                  setSelection("ca1");
                }}
              >
                <RoleIcon role="intermediate" decorative />
                {issuingCa1.commonName}
              </SpineAsideObject>
              <StatusMark state="error" label={c("ca1Aside")} />
            </SpineAside>
          }
        />
        <SpineEdge>
          <StatusMark state="ok" label={c("edgeValid")} />
        </SpineEdge>
        <SpineNode
          marker="expiring"
          emphasis="leaf"
          lineBelow="none"
          selected={selection === "leaf"}
          onSelect={() => {
            setSelection("leaf");
          }}
          name={leaf.commonName}
          meta={`Leaf, ${leaf.algorithm}, ${c("expiresMeta", {
            relative: formatRelative(leaf.validity.notAfter, checkTime, locale),
          })}`}
          aside={
            <SpineAside label={c("sameKey")}>
              <SpineAsideObject
                selected={selection === "key"}
                onSelect={() => {
                  setSelection("key");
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
  );
}
