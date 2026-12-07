// SPDX-License-Identifier: Apache-2.0
/**
 * The "Comparison" tab (mockup 07, S-06-5 to S-06-7): the table of one CSR ↔
 * certificate pair, the partner switch, the key line, the key's partners and
 * "Compare with …" for a CSR without partner.
 */
import {
  oidName,
  type CertificateObject,
  type Comparison,
  type CsrObject,
  type ExtensionInfo,
  type GeneralName,
  type ObjectId,
  type Snapshot,
} from "@pki-inspector/core";
import { Fragment, useState, type ReactNode } from "react";
import { RoleIcon } from "../../components/icons/RoleIcon.tsx";
import { SegmentedControl } from "../../components/SegmentedControl.tsx";
import { StatusMark } from "../../components/status/StatusMark.tsx";
import type { StatusState } from "../../components/status/status.ts";
import { Table } from "../../components/Table.tsx";
import { UnsafeText } from "../../components/values/UnsafeText.tsx";
import { useT } from "../../i18n/useT.ts";
import { useEngine } from "../../state/engine.ts";
import { useSelection } from "../../state/selection.ts";
import { graphNode, roleIcon } from "../analysis/graphInfo.ts";
import { extensionView, generalName } from "../details/extensions.ts";
import {
  algorithmLabel,
  isCertificate,
  objectName,
  type Translate,
} from "../inventory/objects.ts";
import {
  csrComparisonsOf,
  inputNameOf,
  keyComparisonsOf,
  partnerOf,
} from "./comparisonInfo.ts";
import styles from "./Comparison.module.css";

interface Row {
  readonly field: string;
  readonly csr: readonly string[];
  readonly certificate: readonly string[];
  readonly results: readonly { state: StatusState; label: string }[];
}

/** Break opportunities after dots: names wrap between labels. */
function Breakable({ value }: { readonly value: string }) {
  const parts = value.split(/(?<=\.)/u);
  return (
    <>
      {parts.map((part, index) => (
        <Fragment key={index}>
          {index > 0 && <wbr />}
          <UnsafeText value={part} />
        </Fragment>
      ))}
    </>
  );
}

/** DNS names stand alone (mockup 07); other kinds keep their label. */
const sanText = (name: GeneralName): string =>
  name.type === "dns" ? name.value : generalName(name);

function Values({ values }: { readonly values: readonly string[] }) {
  const t = useT();
  if (values.length === 0) {
    return <span className={styles.none}>{t("comparison.none")}</span>;
  }
  return (
    <ul className={styles.values}>
      {values.map((value, index) => (
        <li key={index}>
          <Breakable value={value} />
        </li>
      ))}
    </ul>
  );
}

const nameLines = (object: CsrObject | CertificateObject): string[] =>
  object.subject.rdns
    .flat()
    .reverse()
    .map((value) => `${value.shortName ?? value.type}=${value.value}`);

const extensionLines = (extension: ExtensionInfo | undefined): string[] => {
  if (extension === undefined) {
    return [];
  }
  const view = extensionView(extension);
  return [...(view.values ?? (view.raw === undefined ? [] : [view.raw]))];
};

/** "Client Authentication added", "Key Encipherment removed" for lists. */
function listChanges(
  before: readonly string[],
  after: readonly string[],
  t: Translate,
): { state: StatusState; label: string }[] {
  const added = after.filter((value) => !before.includes(value));
  const removed = before.filter((value) => !after.includes(value));
  return [
    ...removed.map((value) => ({
      state: "info" as const,
      label: t("comparison.removed", { value }),
    })),
    ...added.map((value) => ({
      state: "info" as const,
      label: t("comparison.added", { value }),
    })),
  ];
}

function rowsOf(
  comparison: Comparison,
  csr: CsrObject,
  certificate: CertificateObject,
  t: Translate,
): Row[] {
  const same = { state: "ok" as const, label: t("comparison.same") };
  const rows: Row[] = [
    {
      field: t("comparison.publicKey"),
      csr: [algorithmLabel(csr.publicKey)],
      certificate: [algorithmLabel(certificate.publicKey)],
      results: [
        comparison.sameKey === true
          ? { state: "ok", label: t("comparison.sameKey") }
          : { state: "error", label: t("comparison.keyDiffers") },
      ],
    },
  ];
  const changes = comparison.subjectChanges;
  rows.push({
    field: t("comparison.subject"),
    csr: nameLines(csr),
    certificate: nameLines(certificate),
    results:
      comparison.subject === "changed" && changes !== undefined
        ? [
            ...(changes.removed.length > 0
              ? [
                  {
                    state: "info" as const,
                    label: t("comparison.removedByCa", {
                      attributes: changes.removed.join(", "),
                    }),
                  },
                ]
              : []),
            ...(changes.added.length > 0
              ? [
                  {
                    state: "info" as const,
                    label: t("comparison.addedByCa", {
                      attributes: changes.added.join(", "),
                    }),
                  },
                ]
              : []),
          ]
        : [same],
  });
  const names = comparison.subjectAltNames;
  const nameResults = [
    ...(names?.missing ?? []).map((name: GeneralName) => ({
      state: "warning" as const,
      label: t("comparison.missing", { value: name.value }),
    })),
    ...(names?.added ?? []).map((name: GeneralName) => ({
      state: "info" as const,
      label: t("comparison.added", { value: name.value }),
    })),
  ];
  rows.push({
    field: t("comparison.san"),
    csr: csr.summary.subjectAltNames.map(sanText),
    certificate: certificate.summary.subjectAltNames.map(sanText),
    results: nameResults.length === 0 ? [same] : nameResults,
  });
  for (const extension of comparison.extensions ?? []) {
    const requested = csr.requestedExtensions.find(
      (entry) => entry.oid === extension.oid,
    );
    const issued = certificate.extensions.find(
      (entry) => entry.oid === extension.oid,
    );
    const before = extensionLines(requested);
    const after = extensionLines(issued);
    let results: { state: StatusState; label: string }[];
    switch (extension.status) {
      case "kept":
        results = [same];
        break;
      case "missing":
        results = [
          { state: "warning", label: t("comparison.extensionMissing") },
        ];
        break;
      case "added":
        results = [{ state: "info", label: t("comparison.extensionAdded") }];
        break;
      case "changed": {
        const listed = listChanges(before, after, t);
        results =
          listed.length > 0
            ? listed
            : [{ state: "info", label: t("comparison.extensionChanged") }];
        break;
      }
    }
    rows.push({
      field: oidName(extension.oid),
      csr:
        extension.status === "added" ? [t("comparison.notRequested")] : before,
      certificate: after,
      results,
    });
  }
  return rows;
}

function ObjectLink({
  snapshot,
  id,
}: {
  readonly snapshot: Snapshot;
  readonly id: ObjectId;
}) {
  const t = useT();
  const select = useSelection((state) => state.select);
  const object = snapshot.objects.find((entry) => entry.id === id);
  const node = graphNode(snapshot, id);
  return (
    <button
      type="button"
      className={styles.link}
      onClick={() => {
        select(id);
      }}
    >
      {node !== undefined && <RoleIcon role={roleIcon(node.role)} decorative />}
      <UnsafeText value={object === undefined ? id : objectName(object, t)} />
    </button>
  );
}

/** A CSR without partner chooses a certificate by hand (S-06-2 c). */
function CompareWith({
  snapshot,
  csr,
}: {
  readonly snapshot: Snapshot;
  readonly csr: CsrObject;
}) {
  const t = useT();
  const setPairing = useEngine((state) => state.setPairing);
  const leaves = snapshot.objects.filter((object) => {
    const role = graphNode(snapshot, object.id)?.role;
    return (
      isCertificate(object) && (role === "leaf" || role === "self-signed-leaf")
    );
  });
  return (
    <section className={styles.compareWith} aria-labelledby="compare-with">
      <h3 id="compare-with" className={styles.heading}>
        {t("comparison.compareWith")}
      </h3>
      <p className={styles.hint}>{t("comparison.compareWithHint")}</p>
      {leaves.length === 0 ? (
        <p className={styles.hint}>{t("comparison.noLeaf")}</p>
      ) : (
        <ul className={styles.choices}>
          {leaves.map((leaf) => (
            <li key={leaf.id}>
              <button
                type="button"
                className={styles.choice}
                onClick={() => void setPairing(csr.id, leaf.id)}
              >
                <RoleIcon role="leaf" decorative />
                <UnsafeText value={objectName(leaf, t)} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PairTable({
  snapshot,
  comparison,
}: {
  readonly snapshot: Snapshot;
  readonly comparison: Comparison;
}) {
  const t = useT();
  const setPairing = useEngine((state) => state.setPairing);
  const csr = snapshot.objects.find((entry) => entry.id === comparison.left);
  const certificate = snapshot.objects.find(
    (entry) => entry.id === comparison.right,
  );
  if (
    csr?.kind !== "csr" ||
    "parseError" in csr ||
    certificate === undefined ||
    !isCertificate(certificate)
  ) {
    return null;
  }
  const keyOf = (id: ObjectId) =>
    keyComparisonsOf(snapshot, id).find((entry) => entry.right === id);
  const key = keyOf(certificate.id) ?? keyOf(csr.id);
  return (
    <>
      {comparison.origin !== "same-key" && (
        <p className={styles.origin}>
          <span>
            {t(
              comparison.origin === "manual"
                ? "comparison.manual"
                : "comparison.singlePair",
            )}
          </span>
          {comparison.origin === "manual" && (
            <button
              type="button"
              className={styles.link}
              onClick={() => void setPairing(csr.id, null)}
            >
              {t("comparison.removePairing")}
            </button>
          )}
        </p>
      )}
      {key !== undefined && (
        <p className={styles.keyLine}>
          <StatusMark
            state="privateKey"
            label={t("comparison.keyMatches", {
              input: inputNameOf(snapshot, key.left),
            })}
          />
        </p>
      )}
      <Table
        caption={t("comparison.caption")}
        columns={[
          {
            id: "field",
            header: t("comparison.field"),
            rowHeader: true,
            cell: (row: Row) => row.field,
          },
          {
            id: "csr",
            header: t("comparison.csr"),
            cell: (row) => <Values values={row.csr} />,
          },
          {
            id: "certificate",
            header: t("comparison.certificate"),
            cell: (row) => <Values values={row.certificate} />,
          },
          {
            id: "result",
            header: t("comparison.result"),
            cell: (row) => (
              <ul className={styles.results}>
                {row.results.map((result, index) => (
                  <li key={index}>
                    <StatusMark state={result.state} label={result.label} />
                  </li>
                ))}
              </ul>
            ),
          },
        ]}
        rows={rowsOf(comparison, csr, certificate, t)}
        rowKey={(row) => row.field}
      />
    </>
  );
}

export function ComparisonView({
  snapshot,
  id,
}: {
  readonly snapshot: Snapshot;
  readonly id: ObjectId;
}) {
  const t = useT();
  const object = snapshot.objects.find((entry) => entry.id === id);
  const pairs = csrComparisonsOf(snapshot, id);
  const [chosen, setChosen] = useState<string | null>(null);
  if (object === undefined) {
    return null;
  }
  let content: ReactNode;
  if (object.kind === "private-key") {
    const partners = keyComparisonsOf(snapshot, id).map((entry) =>
      partnerOf(entry, id),
    );
    content = (
      <section aria-labelledby="key-partners">
        <h3 id="key-partners" className={styles.heading}>
          {t("comparison.keyPartners")}
        </h3>
        <ul className={styles.choices}>
          {partners.map((partner) => (
            <li key={partner} className={styles.partner}>
              <ObjectLink snapshot={snapshot} id={partner} />
              <StatusMark state="ok" label={t("comparison.sameKey")} />
            </li>
          ))}
        </ul>
      </section>
    );
  } else {
    const current = pairs.find((pair) => pair.id === chosen) ?? pairs[0];
    if (current === undefined) {
      content =
        object.kind === "csr" && !("parseError" in object) ? (
          <CompareWith snapshot={snapshot} csr={object} />
        ) : null;
    } else {
      content = (
        <>
          {pairs.length > 1 && (
            <SegmentedControl
              aria-label={t("comparison.partner")}
              items={pairs.map((pair) => {
                const partner = snapshot.objects.find(
                  (entry) => entry.id === partnerOf(pair, id),
                );
                return {
                  id: pair.id,
                  label:
                    partner === undefined ? pair.id : objectName(partner, t),
                };
              })}
              selected={current.id}
              onChange={setChosen}
            />
          )}
          <PairTable snapshot={snapshot} comparison={current} />
        </>
      );
    }
  }
  return <div className={styles.comparison}>{content}</div>;
}
