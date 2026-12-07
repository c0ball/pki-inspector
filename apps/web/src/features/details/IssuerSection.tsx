// SPDX-License-Identifier: Apache-2.0
/**
 * "Issuers" in the details (S-04-13): every issuer candidate with its three
 * checks, so a missing path is explained without the graph.
 */
import type { IssuerChecks, ObjectId, Snapshot } from "@pki-inspector/core";
import { StatusMark } from "../../components/status/StatusMark.tsx";
import type { StatusState } from "../../components/status/status.ts";
import { Section } from "../../components/values/Fields.tsx";
import { UnsafeText } from "../../components/values/UnsafeText.tsx";
import type { MessageKey } from "../../i18n/messages.en.ts";
import { useT } from "../../i18n/useT.ts";
import { useSelection } from "../../state/selection.ts";
import { graphNode, issuerRows } from "../analysis/graphInfo.ts";
import { objectName } from "../inventory/objects.ts";
import styles from "./Details.module.css";

const nameState: Readonly<Record<IssuerChecks["name"], StatusState>> = {
  match: "ok",
  "match-encoding-differs": "warning",
  mismatch: "error",
};
const keyIdState: Readonly<Record<IssuerChecks["keyId"], StatusState>> = {
  match: "ok",
  mismatch: "error",
  "not-applicable": "info",
};
const signatureStateOf: Readonly<
  Record<IssuerChecks["signature"], StatusState>
> = {
  valid: "ok",
  invalid: "error",
  unsupported: "unverifiable",
  error: "error",
  "not-checked": "info",
};

function Checks({ checks }: { readonly checks: IssuerChecks }) {
  const t = useT();
  return (
    <ul className={styles.checks}>
      <li>
        <StatusMark
          state={nameState[checks.name]}
          label={t(`check.name.${checks.name}` as MessageKey)}
        />
      </li>
      <li>
        <StatusMark
          state={keyIdState[checks.keyId]}
          label={t(`check.keyId.${checks.keyId}` as MessageKey)}
        />
      </li>
      <li>
        <StatusMark
          state={signatureStateOf[checks.signature]}
          label={t(`check.signature.${checks.signature}` as MessageKey)}
        />
      </li>
    </ul>
  );
}

export function IssuerSection({
  snapshot,
  id,
}: {
  readonly snapshot: Snapshot;
  readonly id: ObjectId;
}) {
  const t = useT();
  const select = useSelection((state) => state.select);
  const node = graphNode(snapshot, id);
  const rows = issuerRows(snapshot, id);
  const self = node?.selfSignature;
  if (rows.length === 0 && self === undefined) {
    return null;
  }
  return (
    <Section title={t("details.issuers")}>
      <ul className={styles.issuers}>
        {self !== undefined && (
          <li className={styles.issuerRow}>
            <span className={styles.issuerName}>{t("details.selfIssued")}</span>
            <StatusMark
              state={signatureStateOf[self]}
              label={t(`check.signature.${self}` as MessageKey)}
            />
          </li>
        )}
        {rows.map((row) => {
          if (row.issuer === null) {
            const placeholder = row.placeholder;
            return (
              <li
                key={placeholder?.id ?? "missing"}
                className={styles.issuerRow}
              >
                <StatusMark
                  state="placeholder"
                  label={t("details.issuerNotInInventory")}
                />
                <span className={styles.issuerName}>
                  <UnsafeText value={placeholder?.expectedSubject ?? ""} />
                </span>
                {(placeholder?.aiaCaIssuers ?? []).map((url) => (
                  <span key={url} className={styles.raw}>
                    AIA: <UnsafeText value={url} />
                  </span>
                ))}
              </li>
            );
          }
          const issuerId = row.issuer;
          const issuer = snapshot.objects.find(
            (object) => object.id === issuerId,
          );
          return (
            <li key={issuerId} className={styles.issuerRow}>
              <button
                type="button"
                className={styles.issuerLink}
                onClick={() => {
                  select(issuerId);
                }}
              >
                <UnsafeText
                  value={
                    issuer === undefined ? issuerId : objectName(issuer, t)
                  }
                />
              </button>
              <Checks checks={row.checks} />
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
