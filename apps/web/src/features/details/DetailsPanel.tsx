// SPDX-License-Identifier: Apache-2.0
import type { Snapshot, UnreadableObject } from "@pki-inspector/core";
import { Notice } from "../../components/Notice.tsx";
import { Panel } from "../../components/Panel.tsx";
import { EmptyState } from "../../components/StateMessage.tsx";
import { useT } from "../../i18n/useT.ts";
import { useEngine } from "../../state/engine.ts";
import { useSelection } from "../../state/selection.ts";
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

/** Details of the selected object (S-03-17). */
export function DetailsPanel() {
  const t = useT();
  const snapshot = useEngine((state) => state.snapshot);
  const selected = useSelection((state) => state.selected);
  const object = snapshot.objects.find((entry) => entry.id === selected);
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
      {content}
    </Panel>
  );
}
