// SPDX-License-Identifier: Apache-2.0
import type { Snapshot, UnreadableObject } from "@pki-inspector/core";
import { Notice } from "../../components/Notice.tsx";
import { useEffect } from "react";
import { Panel } from "../../components/Panel.tsx";
import { Tabs } from "../../components/Tabs.tsx";
import { EmptyState } from "../../components/StateMessage.tsx";
import { useT } from "../../i18n/useT.ts";
import { useEngine } from "../../state/engine.ts";
import { useDetailsView } from "../../state/detailsView.ts";
import { useSelection } from "../../state/selection.ts";
import {
  csrComparisonsOf,
  hasComparisonTab,
} from "../comparison/comparisonInfo.ts";
import { ComparisonView } from "../comparison/ComparisonView.tsx";
import { isCertificate, isKey, isUnreadable } from "../inventory/objects.ts";
import { CertificateView } from "./CertificateView.tsx";
import { CsrView } from "./CsrView.tsx";
import { KeyView } from "./KeyView.tsx";
import { Occurrences } from "./parts.tsx";
import styles from "./Details.module.css";

function UnreadableView({
  snapshot,
  object,
}: {
  readonly snapshot: Snapshot;
  readonly object: UnreadableObject;
}) {
  const t = useT();
  const type = t(`type.${object.kind}`);
  return (
    <article className={styles.details}>
      <Notice state="error" title={t("details.unreadableTitle", { type })}>
        {t("details.unreadableBody", {
          type,
          reason: t(`reason.${object.parseError.reason}`),
        })}
      </Notice>
      <Occurrences snapshot={snapshot} objectId={object.id} />
    </article>
  );
}

/** Details of the selected object (S-03-17), with its comparison (S-06-5). */
export function DetailsPanel() {
  const t = useT();
  const snapshot = useEngine((state) => state.snapshot);
  const selected = useSelection((state) => state.selected);
  const tab = useDetailsView((state) => state.tab);
  const setTab = useDetailsView((state) => state.setTab);
  const follow = useDetailsView((state) => state.follow);
  const object = snapshot.objects.find((entry) => entry.id === selected);
  const withComparison =
    object !== undefined && hasComparisonTab(snapshot, object.id);
  const kind = object?.kind ?? null;
  const paired =
    object !== undefined && csrComparisonsOf(snapshot, object.id).length > 0;
  // A CSR with a comparison opens "Comparison" (S-06-12); same kind keeps it.
  useEffect(() => {
    if (kind !== null) {
      follow(kind, kind === "csr" && paired ? "comparison" : "details");
    }
  }, [kind, paired, follow]);
  let content;
  if (object === undefined) {
    content = <EmptyState>{t("panel.details.empty")}</EmptyState>;
  } else if (isUnreadable(object)) {
    content = <UnreadableView snapshot={snapshot} object={object} />;
  } else if (isKey(object)) {
    content = <KeyView snapshot={snapshot} privateKey={object} />;
  } else if (isCertificate(object)) {
    content = <CertificateView snapshot={snapshot} certificate={object} />;
  } else {
    content = <CsrView snapshot={snapshot} csr={object} />;
  }
  return (
    <Panel area="details" title={t("panel.details.title")}>
      {object !== undefined && withComparison ? (
        <Tabs
          aria-label={t("comparison.tabs")}
          selected={tab}
          onChange={setTab}
          items={[
            { id: "details", label: t("comparison.tabDetails"), content },
            {
              id: "comparison",
              label: t("comparison.tabComparison"),
              content: <ComparisonView snapshot={snapshot} id={object.id} />,
            },
          ]}
        />
      ) : (
        content
      )}
    </Panel>
  );
}
