// SPDX-License-Identifier: Apache-2.0
import { ClipboardTextIcon, FileTextIcon, XIcon } from "@phosphor-icons/react";
import type { InputInfo, ObjectId, Snapshot } from "@pki-inspector/core";
import { IconButton } from "../../components/IconButton.tsx";
import { RoleIcon } from "../../components/icons/RoleIcon.tsx";
import { Notice } from "../../components/Notice.tsx";
import { StatusMark } from "../../components/status/StatusMark.tsx";
import { UnsafeText } from "../../components/values/UnsafeText.tsx";
import type { MessageKey } from "../../i18n/messages.en.ts";
import { useT } from "../../i18n/useT.ts";
import { fragmentRow, fragmentsOf, objectOf, summaryOf } from "./describe.ts";
import styles from "./InputCard.module.css";

interface InputCardProps {
  readonly snapshot: Snapshot;
  readonly input: InputInfo;
  readonly onRemove: () => void;
  /** False inside the inventory, where the input row shows name and kind. */
  readonly showHead?: boolean;
  /** Selects the object of a fragment row (S-03-17). */
  readonly onSelect?: (id: ObjectId) => void;
  readonly selected?: ObjectId | null;
}

/** Name of an input's kind, e.g. "Vault JSON, 4 parts". */
export function inputKind(
  snapshot: Snapshot,
  input: InputInfo,
  t: ReturnType<typeof useT>,
): string {
  return `${t(`container.${input.container}` as MessageKey)}, ${t(
    "inventory.parts",
    { count: fragmentsOf(snapshot, input).length },
  )}`;
}

/** One input: where it came from, what was found, and its parts. */
export function InputCard({
  snapshot,
  input,
  onRemove,
  showHead = true,
  onSelect,
  selected = null,
}: InputCardProps) {
  const t = useT();
  const fragments = fragmentsOf(snapshot, input);
  const rows = fragments.map((fragment) => fragmentRow(snapshot, fragment, t));
  const keys = new Set<string>();
  const encrypted = new Set<string>();
  for (const fragment of fragments) {
    const object = objectOf(snapshot, fragment);
    if (object?.kind === "private-key") {
      (object.publicKeySource === "unavailable" ? encrypted : keys).add(
        object.id,
      );
    }
  }
  const repairs = [
    ...new Set(
      fragments.flatMap((fragment) =>
        fragment.repairs.map((repair) => repair.kind),
      ),
    ),
  ];
  const Icon = input.kind === "file" ? FileTextIcon : ClipboardTextIcon;
  const kind = inputKind(snapshot, input, t);
  return (
    <section
      className={showHead ? styles.card : styles.plain}
      aria-label={showHead ? input.name : undefined}
    >
      {showHead && (
        <div className={styles.head}>
          <Icon className={styles.icon} aria-hidden />
          <div className={styles.text}>
            <span className={styles.name} title={input.name}>
              <UnsafeText value={input.name} />
            </span>
            <span className={styles.kind}>{kind}</span>
          </div>
          <IconButton
            label={t("input.remove", { name: input.name })}
            icon={<XIcon aria-hidden />}
            onPress={onRemove}
          />
        </div>
      )}
      {!showHead && <p className={styles.kind}>{kind}</p>}
      <p className={styles.summary}>{summaryOf(snapshot, input, t)}</p>
      {rows.length > 0 && (
        <ul className={styles.fragments}>
          {rows.map((row) => {
            const content = (
              <>
                <RoleIcon role={row.role} decorative />
                <span className={styles.fragmentText}>
                  <span className={styles.fragmentLabel}>
                    <UnsafeText value={row.label} />
                  </span>
                  <span className={styles.location} title={row.location}>
                    <UnsafeText value={row.location} />
                  </span>
                </span>
                {row.state !== undefined && (
                  <StatusMark
                    state={row.state}
                    variant="symbol"
                    {...(row.stateLabel === undefined
                      ? {}
                      : { label: row.stateLabel })}
                  />
                )}
              </>
            );
            const objectId = row.objectId;
            return (
              <li key={row.id}>
                {objectId !== undefined && onSelect !== undefined ? (
                  <button
                    type="button"
                    className={styles.fragment}
                    aria-pressed={selected === objectId}
                    onClick={() => {
                      onSelect(objectId);
                    }}
                  >
                    {content}
                  </button>
                ) : (
                  <div className={styles.fragment}>{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {repairs.length > 0 && (
        <Notice state="info" title={t("inventory.repairedTitle")}>
          {repairs.map((code) => t(`repair.${code}` as MessageKey)).join(", ")}
        </Notice>
      )}
      {keys.size > 0 && (
        <Notice state="privateKey" title={t("inventory.keyTitle")}>
          {t("inventory.keyBody")}
        </Notice>
      )}
      {encrypted.size > 0 && (
        <Notice state="info" title={t("inventory.encryptedTitle")}>
          {t("inventory.encryptedBody")}
        </Notice>
      )}
    </section>
  );
}
