// SPDX-License-Identifier: Apache-2.0
import { ListBox, ListBoxItem } from "react-aria-components";
import { RoleIcon, type Role } from "./icons/RoleIcon.tsx";
import { StatusMark } from "./status/StatusMark.tsx";
import type { StatusState } from "./status/status.ts";
import { UnsafeText } from "./values/UnsafeText.tsx";
import styles from "./ObjectList.module.css";

export interface ObjectListItem {
  readonly id: string;
  readonly role: Role;
  /** Untrusted (from the certificate); rendered through UnsafeText. */
  readonly name: string;
  readonly meta: string;
  readonly state: StatusState;
  /** Accessible text for the status, if it differs from the state's name. */
  readonly stateLabel?: string;
}

interface ObjectListProps {
  readonly "aria-label": string;
  readonly items: readonly ObjectListItem[];
  readonly selected: string | null;
  readonly onSelect: (id: string) => void;
}

/**
 * The inventory as a list with single selection. Arrow keys move, the
 * selection is shared with graph, details and findings.
 */
export function ObjectList({
  "aria-label": ariaLabel,
  items,
  selected,
  onSelect,
}: ObjectListProps) {
  return (
    <ListBox
      className={styles.list}
      aria-label={ariaLabel}
      items={items}
      selectionMode="single"
      // Selection follows the arrow keys, as in desktop lists.
      selectionBehavior="replace"
      selectedKeys={selected === null ? [] : [selected]}
      onSelectionChange={(keys) => {
        if (keys === "all") {
          return;
        }
        const key = keys.values().next().value;
        if (typeof key === "string") {
          onSelect(key);
        }
      }}
    >
      {(item) => (
        <ListBoxItem
          id={item.id}
          className={styles.row}
          textValue={item.name}
          data-placeholder={item.role === "placeholder" || undefined}
        >
          <span className={styles.icon}>
            {/* The meta line names the role; the symbol stays decorative. */}
            <RoleIcon role={item.role} decorative />
          </span>
          <span className={styles.text}>
            <span className={styles.name}>
              <UnsafeText value={item.name} />
            </span>
            <span className={styles.meta}>{item.meta}</span>
          </span>
          <StatusMark
            state={item.state}
            variant="symbol"
            {...(item.stateLabel === undefined
              ? {}
              : { label: item.stateLabel })}
          />
        </ListBoxItem>
      )}
    </ListBox>
  );
}
