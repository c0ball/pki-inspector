// SPDX-License-Identifier: Apache-2.0
import type { ReactNode } from "react";
import { ToggleButton, ToggleButtonGroup } from "react-aria-components";
import controls from "./controls.module.css";

export interface Segment<Id extends string> {
  readonly id: Id;
  readonly label: ReactNode;
  /** Optional count after the label, e.g. findings per severity. */
  readonly count?: number;
}

interface SegmentedControlProps<Id extends string> {
  readonly "aria-label": string;
  readonly items: readonly Segment<Id>[];
  readonly selected: Id;
  readonly onChange: (id: Id) => void;
  readonly size?: "regular" | "small";
}

/**
 * One choice out of a few, always visible (language, theme, filters, number
 * format). Exactly one segment is selected; arrow keys move between them.
 */
export function SegmentedControl<Id extends string>({
  "aria-label": ariaLabel,
  items,
  selected,
  onChange,
  size = "regular",
}: SegmentedControlProps<Id>) {
  return (
    <ToggleButtonGroup
      className={size === "small" ? controls.groupSmall : controls.group}
      aria-label={ariaLabel}
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={[selected]}
      onSelectionChange={(keys) => {
        const key = keys.values().next().value;
        const item = items.find((entry) => entry.id === key);
        if (item !== undefined) {
          onChange(item.id);
        }
      }}
    >
      {items.map((item) => (
        <ToggleButton
          key={item.id}
          id={item.id}
          className={size === "small" ? controls.toggleSmall : controls.toggle}
        >
          {item.label}
          {item.count !== undefined && (
            <span className={controls.count}>{item.count}</span>
          )}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
