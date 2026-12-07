// SPDX-License-Identifier: Apache-2.0
import { useT } from "../../i18n/useT.ts";
import type { MessageKey } from "../../i18n/messages.en.ts";
import styles from "./RoleIcon.module.css";

export type Role =
  | "root"
  | "intermediate"
  | "leaf"
  | "certificate"
  | "csr"
  | "key"
  | "placeholder";

const labelKey: Readonly<Record<Role, MessageKey>> = {
  root: "role.root",
  intermediate: "role.intermediate",
  leaf: "role.leaf",
  certificate: "role.certificate",
  csr: "role.csr",
  key: "role.key",
  placeholder: "role.placeholder",
};

/*
 * Own symbols (S-01b-8), drawn on a 16 px grid with a 1.5 px stroke. Each
 * shows the object's place in the chain, like a short piece of the spine in
 * the chain view: the root starts the line, an intermediate passes it on, a
 * leaf ends it. Dashed means "not a signed certificate in the inventory".
 */
const dashed = "2 1.75";

function Shape({ role }: { readonly role: Role }) {
  switch (role) {
    case "root":
      return (
        <>
          <circle cx="8" cy="7" r="3.5" fill="currentColor" stroke="none" />
          <path d="M8 10.5V16" />
        </>
      );
    case "intermediate":
      return (
        <>
          <circle cx="8" cy="8" r="3.25" />
          <path d="M8 0v4.75M8 11.25V16" />
        </>
      );
    case "leaf":
      return (
        <>
          <circle cx="8" cy="9" r="3.25" />
          <circle cx="8" cy="9" r="1.1" fill="currentColor" stroke="none" />
          <path d="M8 0v5.75" />
        </>
      );
    case "certificate":
      // Place in the chain not known yet: a node without lines.
      return (
        <>
          <circle cx="8" cy="8" r="4.75" />
          <circle cx="8" cy="8" r="1.1" fill="currentColor" stroke="none" />
        </>
      );
    case "csr":
      return (
        <>
          <circle cx="8" cy="8" r="4.75" strokeDasharray={dashed} />
          <circle cx="8" cy="8" r="1.1" fill="currentColor" stroke="none" />
        </>
      );
    case "key":
      return (
        <>
          <circle cx="4.75" cy="8" r="2.75" />
          <path d="M7.5 8h7.25M12 8v2.5M14.5 8v2" />
        </>
      );
    case "placeholder":
      return (
        <>
          <circle cx="8" cy="7" r="3.5" strokeDasharray={dashed} />
          <path d="M8 10.5V16" strokeDasharray={dashed} />
        </>
      );
  }
}

interface RoleIconProps {
  readonly role: Role;
  /** Decorative when the role is already written next to it. */
  readonly decorative?: boolean;
}

export function RoleIcon({ role, decorative = false }: RoleIconProps) {
  const t = useT();
  return (
    <svg
      className={styles.icon}
      data-role={role}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      {...(decorative
        ? { "aria-hidden": true }
        : { role: "img", "aria-label": t(labelKey[role]) })}
    >
      <Shape role={role} />
    </svg>
  );
}

export function roleLabelKey(role: Role): MessageKey {
  return labelKey[role];
}

/** Role symbol with its name, e.g. above an object's title. */
export function RoleBadge({ role }: { readonly role: Role }) {
  const t = useT();
  return (
    <span className={styles.badge} data-role={role}>
      <RoleIcon role={role} decorative />
      {t(labelKey[role])}
    </span>
  );
}
