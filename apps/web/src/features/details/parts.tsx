// SPDX-License-Identifier: Apache-2.0
/** Pieces shared by the details of certificates, CSRs and keys. */
import { FileTextIcon } from "@phosphor-icons/react";
import {
  oidTextsDe,
  oidTextsEn,
  type ExtensionInfo,
  type NameInfo,
  type ObjectId,
  type Snapshot,
} from "@pki-inspector/core";
import { Notice } from "../../components/Notice.tsx";
import { DistinguishedName } from "../../components/values/DistinguishedName.tsx";
import { Section } from "../../components/values/Fields.tsx";
import { UnsafeText } from "../../components/values/UnsafeText.tsx";
import { useT } from "../../i18n/useT.ts";
import { usePreferences } from "../../state/preferences.ts";
import { locationOf } from "../inventory/describe.ts";
import { extensionView } from "./extensions.ts";
import styles from "./Details.module.css";

/** RDNs of a name, most specific first, as Mockup 04 lists them (S-03-15). */
export function NameFields({ name }: { readonly name: NameInfo }) {
  const rows = [...name.rdns].reverse().flatMap((rdn) =>
    [...rdn].reverse().map((value) => ({
      type: value.shortName ?? value.type,
      value: value.value,
    })),
  );
  return <DistinguishedName rdns={rows} />;
}

export function ExtensionList({
  extensions,
}: {
  readonly extensions: readonly ExtensionInfo[];
}) {
  const t = useT();
  const locale = usePreferences((state) => state.locale);
  const explanations = locale === "de" ? oidTextsDe : oidTextsEn;
  return (
    <ul className={styles.extensions}>
      {extensions.map((extension, index) => {
        const view = extensionView(extension);
        const explanation = explanations[view.oid];
        return (
          <li key={`${view.oid}-${String(index)}`} className={styles.extension}>
            <div className={styles.extensionHead}>
              <span className={styles.extensionName}>{view.name}</span>
              {view.critical && (
                <span className={styles.critical}>{t("details.critical")}</span>
              )}
              <code className={styles.oid}>{view.oid}</code>
            </div>
            {explanation !== undefined && (
              <p className={styles.explanation}>{explanation}</p>
            )}
            {view.unreadable ? (
              <Notice
                state="warning"
                title={t("details.extensionUnreadable")}
              />
            ) : view.values === null ? (
              <p className={styles.raw}>
                {t("details.extensionRaw")} {view.raw}
              </p>
            ) : (
              <ul className={styles.extensionValues}>
                {view.values.map((value, valueIndex) => (
                  <li key={valueIndex}>
                    <UnsafeText value={value} />
                  </li>
                ))}
              </ul>
            )}
            {view.unknownCritical && (
              <Notice state="warning" title={t("details.unknownCritical")} />
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** "Found in": every input and location of an object (S-03-17). */
export function Occurrences({
  snapshot,
  objectId,
}: {
  readonly snapshot: Snapshot;
  readonly objectId: ObjectId;
}) {
  const t = useT();
  const object = snapshot.objects.find((entry) => entry.id === objectId);
  const fragments = (object?.occurrences ?? []).flatMap((id) => {
    const fragment = snapshot.fragments.find((entry) => entry.id === id);
    return fragment === undefined ? [] : [fragment];
  });
  return (
    <Section title={t("details.foundIn")}>
      <ul className={styles.occurrences}>
        {fragments.map((fragment) => (
          <li key={fragment.id} className={styles.occurrence}>
            <FileTextIcon aria-hidden className={styles.occurrenceIcon} />
            <span className={styles.occurrenceInput}>
              <UnsafeText
                value={
                  snapshot.inputs.find((input) => input.id === fragment.inputId)
                    ?.name ?? ""
                }
              />
            </span>
            <span className={styles.occurrenceLocation}>
              <UnsafeText value={locationOf(snapshot, fragment, t)} />
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}
