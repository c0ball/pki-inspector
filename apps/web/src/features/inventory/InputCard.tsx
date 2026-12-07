// SPDX-License-Identifier: Apache-2.0
import { ClipboardTextIcon, FileTextIcon, XIcon } from "@phosphor-icons/react";
import type { InputInfo, Snapshot } from "@pki-inspector/core";
import { IconButton } from "../../components/IconButton.tsx";
import { RoleIcon } from "../../components/icons/RoleIcon.tsx";
import { Notice } from "../../components/Notice.tsx";
import { StatusMark } from "../../components/status/StatusMark.tsx";
import type { MessageKey } from "../../i18n/messages.en.ts";
import { useT } from "../../i18n/useT.ts";
import { fragmentRow, fragmentsOf, objectOf, summaryOf } from "./describe.ts";
import styles from "./InputCard.module.css";

interface InputCardProps {
  readonly snapshot: Snapshot;
  readonly input: InputInfo;
  readonly onRemove: () => void;
}

/** One input: where it came from, what was found, and its parts. */
export function InputCard({ snapshot, input, onRemove }: InputCardProps) {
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
  const kind = `${t(`container.${input.container}` as MessageKey)}, ${t(
    "inventory.parts",
    {
      count: fragments.length,
    },
  )}`;
  return (
    <section className={styles.card} aria-label={input.name}>
      <div className={styles.head}>
        <Icon className={styles.icon} aria-hidden />
        <div className={styles.text}>
          <span className={styles.name} title={input.name}>
            {input.name}
          </span>
          <span className={styles.kind}>{kind}</span>
        </div>
        <IconButton
          label={t("input.remove", { name: input.name })}
          icon={<XIcon aria-hidden />}
          onPress={onRemove}
        />
      </div>
      <p className={styles.summary}>{summaryOf(snapshot, input, t)}</p>
      {rows.length > 0 && (
        <ul className={styles.fragments}>
          {rows.map((row) => (
            <li key={row.id} className={styles.fragment}>
              <RoleIcon role={row.role} decorative />
              <span className={styles.fragmentText}>
                <span className={styles.fragmentHead}>
                  <span className={styles.fragmentLabel}>{row.label}</span>
                  {row.shortId !== undefined && (
                    <code className={styles.shortId}>{row.shortId}</code>
                  )}
                </span>
                <span className={styles.location} title={row.location}>
                  {row.location}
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
            </li>
          ))}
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
