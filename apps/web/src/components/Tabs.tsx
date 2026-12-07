// SPDX-License-Identifier: Apache-2.0
import type { ReactNode } from "react";
import {
  Tab,
  TabList,
  TabPanel,
  Tabs as AriaTabs,
} from "react-aria-components";
import styles from "./Tabs.module.css";

export interface TabItem<Id extends string> {
  readonly id: Id;
  readonly label: ReactNode;
  readonly content: ReactNode;
}

interface TabsProps<Id extends string> {
  readonly "aria-label": string;
  readonly items: readonly TabItem<Id>[];
  readonly selected?: Id;
  readonly onChange?: (id: Id) => void;
}

/** Views of the same object, e.g. Details and Comparison in the right pane. */
export function Tabs<Id extends string>({
  "aria-label": ariaLabel,
  items,
  selected,
  onChange,
}: TabsProps<Id>) {
  return (
    <AriaTabs
      className={styles.tabs}
      {...(selected === undefined ? {} : { selectedKey: selected })}
      onSelectionChange={(key) => {
        const item = items.find((entry) => entry.id === key);
        if (item !== undefined) {
          onChange?.(item.id);
        }
      }}
    >
      <TabList className={styles.list} aria-label={ariaLabel}>
        {items.map((item) => (
          <Tab key={item.id} id={item.id} className={styles.tab}>
            {item.label}
          </Tab>
        ))}
      </TabList>
      {items.map((item) => (
        <TabPanel key={item.id} id={item.id} className={styles.panel}>
          {item.content}
        </TabPanel>
      ))}
    </AriaTabs>
  );
}
