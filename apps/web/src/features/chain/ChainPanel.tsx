// SPDX-License-Identifier: Apache-2.0
/**
 * The chain of the selected object as a typographic spine (E19, S-05-2):
 * the preferred path, further paths as branches, boxes beside the nodes and
 * the link checks on the edges. Renders the model from `chainView`.
 */
import {
  algorithmFindingsOf,
  KEY_CODES,
  markLabel,
  SIGNATURE_CODES,
} from "../algorithms/marks.ts";
import {
  validityAt,
  type CertificateObject,
  type ObjectId,
  type Snapshot,
} from "@pki-inspector/core";
import {
  ArrowDownIcon,
  ArrowsClockwiseIcon,
  ArrowUpIcon,
} from "@phosphor-icons/react";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import {
  Spine,
  SpineAside,
  SpineAsideObject,
  SpineEdge,
  SpineNode,
  SpineUrl,
  type Marker,
} from "../../components/chain/Spine.tsx";
import { RoleIcon } from "../../components/icons/RoleIcon.tsx";
import { Panel } from "../../components/Panel.tsx";
import { EmptyState } from "../../components/StateMessage.tsx";
import { StatusMark } from "../../components/status/StatusMark.tsx";
import type { StatusState } from "../../components/status/status.ts";
import { formatDate, formatRelative } from "../../components/format/date.ts";
import { UnsafeText } from "../../components/values/UnsafeText.tsx";
import { useT } from "../../i18n/useT.ts";
import type { MessageKey } from "../../i18n/messages.en.ts";
import { useEngine } from "../../state/engine.ts";
import { usePreferences } from "../../state/preferences.ts";
import { useSelection } from "../../state/selection.ts";
import { graphNode, roleIcon, roleLabelKey } from "../analysis/graphInfo.ts";
import {
  algorithmLabel,
  isCertificate,
  objectName,
  type Translate,
} from "../inventory/objects.ts";
import {
  chainView,
  shownObjects,
  type Aside,
  type Branch,
  type Link,
  type NodeRef,
  type SpineModel,
} from "./chainView.ts";
import styles from "./ChainPanel.module.css";

/** Branches shown before "Show N more paths" (S-05-10, two after the check of the sprint). */
const VISIBLE_BRANCHES = 2;

const signatureState: Readonly<Record<string, StatusState>> = {
  valid: "ok",
  invalid: "error",
  unsupported: "unverifiable",
  error: "error",
  "not-checked": "info",
};

/** Status marks on an edge (S-05-8): the signature, and what does not fit. */
function LinkMarks({ link }: { readonly link: Link }) {
  const t = useT();
  if (link.checks === null) {
    return (
      <StatusMark
        state="unverifiable"
        label={t("details.signatureIssuerMissing")}
      />
    );
  }
  const { signature, name, keyId } = link.checks;
  return (
    <span className={styles.marks}>
      <StatusMark
        state={signatureState[signature] ?? "info"}
        label={t(`check.signature.${signature}` as MessageKey)}
      />
      {name !== "match" && (
        <StatusMark
          state={name === "mismatch" ? "error" : "warning"}
          label={t(`check.name.${name}` as MessageKey)}
        />
      )}
      {keyId !== "match" && (
        <StatusMark
          state={keyId === "mismatch" ? "error" : "info"}
          label={t(`check.keyId.${keyId}` as MessageKey)}
        />
      )}
    </span>
  );
}

function certificateOf(
  snapshot: Snapshot,
  id: string,
): CertificateObject | undefined {
  const object = snapshot.objects.find((entry) => entry.id === id);
  return object !== undefined && isCertificate(object) ? object : undefined;
}

function nameOf(snapshot: Snapshot, id: string, t: Translate): string {
  const object = snapshot.objects.find((entry) => entry.id === id);
  if (object !== undefined) {
    return objectName(object, t);
  }
  // A missing issuer: the CN its child names, as in the reference screen.
  const edge = snapshot.graph.edges.find(
    (entry) => entry.kind === "issued-by" && entry.to === id,
  );
  const child =
    edge === undefined ? undefined : certificateOf(snapshot, edge.from);
  const cn = child?.issuer.rdns
    .flat()
    .findLast((value) => value.type === "2.5.4.3")?.value;
  if (cn !== undefined && cn !== "") {
    return cn;
  }
  const placeholder = snapshot.graph.nodes.find(
    (node) => node.kind === "placeholder" && node.id === id,
  );
  return placeholder?.kind === "placeholder" ? placeholder.expectedSubject : id;
}

/**
 * A name from a certificate with break opportunities after dots, so long
 * host names wrap between labels (mockup 09), not inside them.
 */
function Name({ value }: { readonly value: string }) {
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

/** Marker and the line under the name of a certificate (S-05-9). */
function useNodeText(snapshot: Snapshot, id: string, compact: boolean) {
  const t = useT();
  const locale = usePreferences((state) => state.locale);
  const certificate = certificateOf(snapshot, id);
  const node = graphNode(snapshot, id);
  if (certificate === undefined || node === undefined) {
    return { marker: "unverifiable" as Marker, meta: "" as ReactNode };
  }
  const time = snapshot.validationTime;
  const { notBefore, notAfter } = certificate.validity;
  const validity = validityAt(notBefore, notAfter, time);
  const parts = [
    t(roleLabelKey[node.role]),
    algorithmLabel(certificate.publicKey),
  ];
  // "Self-signed leaf" says it already.
  if (node.role === "root") {
    parts.push(t("chain.selfSigned"));
  }
  // A branch shows only the validity; its box is narrow (mockup 05).
  const kind = compact ? "" : parts.join(", ");
  let marker: Marker = "ok";
  let meta: string;
  switch (validity.state) {
    case "expired":
      marker = "expired";
      meta = t("meta.expired", {
        kind,
        relative: formatRelative(notAfter, time, locale),
      });
      break;
    case "not-yet-valid":
      marker = "expired";
      meta = t("meta.notYetValid", {
        kind,
        date: formatDate(notBefore, locale),
      });
      break;
    case "expiring":
      marker = "expiring";
      meta = t("meta.expiring", {
        kind,
        relative: formatRelative(notAfter, time, locale),
      });
      break;
    case "valid":
      meta = t("meta.valid", { kind, date: formatDate(notAfter, locale) });
      break;
  }
  // Only a root's own signature matters; a rollover link's never verifies.
  const self =
    node.role === "root" || node.role === "self-signed-leaf"
      ? node.selfSignature
      : undefined;
  // Algorithm findings beside the algorithm, errors and warnings only
  // (S-09-8); one symbol per severity, its label names every reason.
  const algorithmMarks = new Map<"error" | "warning", string[]>();
  for (const finding of algorithmFindingsOf(snapshot, certificate.id, [
    ...KEY_CODES,
    ...SIGNATURE_CODES,
  ])) {
    if (finding.severity !== "info") {
      algorithmMarks.set(finding.severity, [
        ...(algorithmMarks.get(finding.severity) ?? []),
        markLabel(finding, t, locale),
      ]);
    }
  }
  return {
    marker,
    meta: (
      <>
        <span>{compact ? meta.replace(/^, /u, "") : meta}</span>
        {[...algorithmMarks].map(([severity, labels]) => (
          <StatusMark
            key={severity}
            state={severity}
            label={labels.join("; ")}
            variant="symbol"
          />
        ))}
        {self !== undefined && self !== "valid" && (
          <StatusMark
            state={signatureState[self] ?? "info"}
            label={t(`check.signature.${self}` as MessageKey)}
          />
        )}
      </>
    ) as ReactNode,
  };
}

interface NodeProps {
  readonly snapshot: Snapshot;
  readonly node: NodeRef;
  readonly selected: ObjectId | null;
  readonly emphasis?: "leaf" | "regular";
  readonly badge?: ReactNode;
  readonly lineAbove: "solid" | "dashed" | "none";
  readonly lineBelow: "solid" | "dashed" | "none";
  readonly aside?: ReactNode;
  readonly compact?: boolean;
}

function ChainNode({
  snapshot,
  node,
  selected,
  emphasis = "regular",
  badge,
  lineAbove,
  lineBelow,
  aside,
  compact = false,
}: NodeProps) {
  const t = useT();
  const select = useSelection((state) => state.select);
  const text = useNodeText(snapshot, node.id, compact);
  if (node.kind === "placeholder") {
    const placeholder = snapshot.graph.nodes.find(
      (entry) => entry.kind === "placeholder" && entry.id === node.id,
    );
    const info = placeholder?.kind === "placeholder" ? placeholder : undefined;
    return (
      <SpineNode
        marker="placeholder"
        emphasis="placeholder"
        lineAbove={lineAbove}
        lineBelow={lineBelow}
        aside={aside}
        name={<Name value={nameOf(snapshot, node.id, t)} />}
        meta={
          <>
            <StatusMark state="placeholder" label={t("chain.missing")} />
            <span>{t("chain.notInInventory")}</span>
            {info?.expectedKeyId != null && (
              <span>
                {t("chain.expectedKeyId")}{" "}
                <SpineUrl>{info.expectedKeyId.toUpperCase()}</SpineUrl>
              </span>
            )}
            {(info?.aiaCaIssuers ?? []).map((url) => (
              <span key={url}>
                {t("chain.aia")}{" "}
                <SpineUrl>
                  <UnsafeText value={url} />
                </SpineUrl>
              </span>
            ))}
          </>
        }
      />
    );
  }
  return (
    <SpineNode
      marker={text.marker}
      emphasis={emphasis}
      lineAbove={lineAbove}
      lineBelow={lineBelow}
      aside={aside}
      selected={selected === node.id}
      onSelect={() => {
        select(node.id);
      }}
      name={
        <>
          <Name value={nameOf(snapshot, node.id, t)} />
          {badge}
        </>
      }
      meta={text.meta}
    />
  );
}

/** Line style between `nodes[index]` (issuer) and `nodes[index + 1]`. */
const lineBetween = (spine: SpineModel, index: number): "solid" | "dashed" =>
  spine.nodes[index]?.kind === "placeholder" ? "dashed" : "solid";

function AsideBox({
  snapshot,
  aside,
  selected,
}: {
  readonly snapshot: Snapshot;
  readonly aside: Aside;
  readonly selected: ObjectId | null;
}) {
  const t = useT();
  const select = useSelection((state) => state.select);
  const node = graphNode(snapshot, aside.id);
  const object = (
    <SpineAsideObject
      selected={selected === aside.id}
      onSelect={() => {
        select(aside.id);
      }}
    >
      {node !== undefined && <RoleIcon role={roleIcon(node.role)} decorative />}
      <span>
        <Name value={nameOf(snapshot, aside.id, t)} />
      </span>
    </SpineAsideObject>
  );
  if (aside.kind === "same-key") {
    return <SpineAside label={t("chain.sameKey")}>{object}</SpineAside>;
  }
  if (aside.kind === "compared") {
    return (
      <SpineAside tone="error" label={t("chain.compared")}>
        {object}
      </SpineAside>
    );
  }
  return (
    <SpineAside tone="error">
      {object}
      <StatusMark state="error" label={t(`chain.rejected.${aside.reason}`)} />
    </SpineAside>
  );
}

function BranchBox({
  snapshot,
  branch,
  number,
  selected,
}: {
  readonly snapshot: Snapshot;
  readonly branch: Branch;
  readonly number: number;
  readonly selected: ObjectId | null;
}) {
  const t = useT();
  const label = t("chain.path", { number });
  return (
    <SpineAside label={label}>
      {branch.joins !== undefined && (
        <span className={styles.note}>
          <ArrowUpIcon aria-hidden />
          {t("chain.joinsAt", { name: nameOf(snapshot, branch.joins, t) })}
        </span>
      )}
      <Spine size="compact" label={label}>
        <SpineRows
          snapshot={snapshot}
          spine={branch}
          selected={selected}
          compact
        />
      </Spine>
      <span className={styles.note}>
        <ArrowDownIcon aria-hidden />
        {t("chain.alsoIssues", { name: nameOf(snapshot, branch.issues, t) })}
      </span>
      {branch.entry.checks?.signature !== "valid" && (
        <LinkMarks link={branch.entry} />
      )}
    </SpineAside>
  );
}

/** The nodes and edges of a spine or branch, with its top end. */
function SpineRows({
  snapshot,
  spine,
  selected,
  compact = false,
  badge,
  asideOf,
}: {
  readonly snapshot: Snapshot;
  readonly spine: SpineModel;
  readonly selected: ObjectId | null;
  readonly compact?: boolean;
  readonly badge?: ReactNode;
  readonly asideOf?: (node: NodeRef) => ReactNode;
}) {
  const t = useT();
  const openTop = spine.end === "cycle" || spine.end === "depth-limit";
  const last = spine.nodes.length - 1;
  return (
    <>
      {spine.end === "cycle" && spine.cycleTo !== undefined && (
        <SpineEdge line="dashed">
          <span className={styles.marks}>
            <StatusMark state="warning" label={t("chain.cycle")} />
            <span className={styles.note}>
              <ArrowsClockwiseIcon aria-hidden />
              {t("chain.cycleBack", {
                name: nameOf(snapshot, spine.cycleTo, t),
              })}
            </span>
          </span>
        </SpineEdge>
      )}
      {spine.end === "depth-limit" && (
        <SpineEdge line="dashed">
          <span className={styles.note}>
            {t("chain.depthLimit", { count: spine.nodes.length })}
          </span>
        </SpineEdge>
      )}
      {spine.nodes.map((node, index) => (
        <Fragment key={node.id}>
          <ChainNode
            snapshot={snapshot}
            node={node}
            selected={selected}
            emphasis={!compact && index === last ? "leaf" : "regular"}
            badge={index === 0 ? badge : undefined}
            lineAbove={
              index === 0
                ? openTop
                  ? "dashed"
                  : "none"
                : lineBetween(spine, index - 1)
            }
            lineBelow={index === last ? "none" : lineBetween(spine, index)}
            aside={asideOf?.(node)}
            compact={compact}
          />
          {index < last && spine.links[index] !== undefined && (
            <SpineEdge line={lineBetween(spine, index)}>
              <LinkMarks link={spine.links[index]} />
            </SpineEdge>
          )}
        </Fragment>
      ))}
    </>
  );
}

function ChainContent({
  snapshot,
  anchor,
  selected,
}: {
  readonly snapshot: Snapshot;
  readonly anchor: ObjectId | null;
  readonly selected: ObjectId | null;
}) {
  const t = useT();
  const select = useSelection((state) => state.select);
  const [allBranches, setAllBranches] = useState(false);
  const view = chainView(snapshot, anchor);
  if (view.kind === "empty") {
    return <EmptyState>{t(`chain.empty.${view.reason}`)}</EmptyState>;
  }
  const branches = allBranches
    ? view.branches
    : view.branches.slice(0, VISIBLE_BRANCHES);
  const hidden = view.branches.length - branches.length;
  const numbers = new Map(
    view.branches.map((branch, index) => [branch, index + 2]),
  );
  const asideOf = (node: NodeRef): ReactNode => {
    const boxes = view.asides.get(node.id) ?? [];
    const attached = branches.filter((branch) => branch.issues === node.id);
    if (boxes.length === 0 && attached.length === 0) {
      return undefined;
    }
    return (
      <div className={styles.asides}>
        {boxes.map((aside) => (
          <AsideBox
            key={aside.id}
            snapshot={snapshot}
            aside={aside}
            selected={selected}
          />
        ))}
        {attached.map((branch) => (
          <BranchBox
            key={branch.nodes.map((entry) => entry.id).join(" ")}
            snapshot={snapshot}
            branch={branch}
            number={numbers.get(branch) ?? 2}
            selected={selected}
          />
        ))}
      </div>
    );
  };
  return (
    <div className={styles.canvas}>
      <Spine
        label={t("chain.label", { name: nameOf(snapshot, view.anchor, t) })}
      >
        <SpineRows
          snapshot={snapshot}
          spine={view.spine}
          selected={selected}
          asideOf={asideOf}
          badge={
            view.branches.length > 0 ? (
              <StatusMark
                state="ok"
                variant="badge"
                label={t("chain.preferred")}
              />
            ) : undefined
          }
        />
        {view.issued.length > 0 && (
          <SpineEdge line="none">
            <span className={styles.issued}>
              <span>{t("chain.issues", { count: view.issued.length })}</span>
              {view.issued.map((id) => (
                <button
                  key={id}
                  type="button"
                  className={styles.link}
                  onClick={() => {
                    select(id);
                  }}
                >
                  <UnsafeText value={nameOf(snapshot, id, t)} />
                </button>
              ))}
            </span>
          </SpineEdge>
        )}
      </Spine>
      {view.branches.length > VISIBLE_BRANCHES && (
        <button
          type="button"
          className={styles.more}
          onClick={() => {
            setAllBranches((current) => !current);
          }}
        >
          {hidden > 0
            ? t("chain.morePaths", { count: hidden })
            : t("chain.fewerPaths")}
        </button>
      )}
    </div>
  );
}

function summaryOf(snapshot: Snapshot, anchor: ObjectId | null, t: Translate) {
  const view = chainView(snapshot, anchor);
  if (view.kind === "empty") {
    return undefined;
  }
  const paths = t("chain.paths", { count: view.summary.paths });
  return view.summary.paths > 1
    ? t("chain.summaryPreferred", { paths })
    : t("chain.summary", { paths, end: t(`chain.end.${view.summary.end}`) });
}

/**
 * The anchor follows the selection unless the selected object is shown in
 * the current chain (S-05-7).
 */
function useAnchor(snapshot: Snapshot, selected: ObjectId | null) {
  const [anchor, setAnchor] = useState<ObjectId | null>(selected);
  const current = anchor === null ? null : chainView(snapshot, anchor);
  const keep =
    selected !== null &&
    current !== null &&
    current.kind === "chain" &&
    snapshot.objects.some((object) => object.id === anchor) &&
    shownObjects(current).has(selected);
  const effective = keep ? anchor : selected;
  useEffect(() => {
    setAnchor(effective);
  }, [effective]);
  return effective;
}

export function ChainPanel() {
  const t = useT();
  const snapshot = useEngine((state) => state.snapshot);
  const selected = useSelection((state) => state.selected);
  const anchor = useAnchor(snapshot, selected);
  return (
    <Panel
      area="graph"
      title={t("chain.title")}
      detail={summaryOf(snapshot, anchor, t)}
    >
      <ChainContent
        key={anchor ?? "none"}
        snapshot={snapshot}
        anchor={anchor}
        selected={selected}
      />
    </Panel>
  );
}
