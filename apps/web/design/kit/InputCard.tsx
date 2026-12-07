// SPDX-License-Identifier: Apache-2.0
/**
 * One input in the inventory (mockup of the S2 recognition summary): where it
 * came from, what was found, and the fragments with their location.
 */
import { ClipboardTextIcon, FileTextIcon, XIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { IconButton } from "../../src/components/IconButton.tsx";
import { RoleIcon, type Role } from "../../src/components/icons/RoleIcon.tsx";
import { StatusMark } from "../../src/components/status/StatusMark.tsx";
import type { StatusState } from "../../src/components/status/status.ts";
import styles from "./InputCard.module.css";

export interface Fragment {
  readonly role: Role;
  readonly label: string;
  /** e.g. `ca_chain[0]`, `lines 12–31` */
  readonly location: string;
  readonly state?: StatusState;
  readonly stateLabel?: string;
}

interface InputCardProps {
  readonly name: string;
  readonly kind: string;
  readonly summary: string;
  readonly source: "file" | "paste";
  readonly removeLabel: string;
  readonly fragments?: readonly Fragment[];
  readonly fragmentsLabel?: string;
  readonly children?: ReactNode;
}

export function InputCard({
  name,
  kind,
  summary,
  source,
  removeLabel,
  fragments,
  fragmentsLabel,
  children,
}: InputCardProps) {
  const Icon = source === "file" ? FileTextIcon : ClipboardTextIcon;
  return (
    <section className={styles.card} aria-label={name}>
      <div className={styles.head}>
        <Icon className={styles.icon} aria-hidden />
        <div className={styles.text}>
          <span className={styles.name}>{name}</span>
          <span className={styles.kind}>{kind}</span>
        </div>
        <IconButton label={removeLabel} icon={<XIcon aria-hidden />} />
      </div>
      <p className={styles.summary}>{summary}</p>
      {fragments !== undefined && (
        <ul className={styles.fragments} aria-label={fragmentsLabel}>
          {fragments.map((fragment) => (
            <li key={fragment.location} className={styles.fragment}>
              <RoleIcon role={fragment.role} decorative />
              <span className={styles.fragmentLabel}>{fragment.label}</span>
              <code className={styles.location}>{fragment.location}</code>
              {fragment.state !== undefined && (
                <StatusMark
                  state={fragment.state}
                  variant="symbol"
                  {...(fragment.stateLabel === undefined
                    ? {}
                    : { label: fragment.stateLabel })}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      {children}
    </section>
  );
}
