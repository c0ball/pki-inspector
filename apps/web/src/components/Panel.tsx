// SPDX-License-Identifier: Apache-2.0
import { useId, type ReactNode } from "react";
import styles from "./Panel.module.css";

interface PanelProps {
  readonly title: string;
  readonly area: "input" | "graph" | "details" | "findings";
  readonly children: ReactNode;
}

/** A labelled region of the main layout. */
export function Panel({ title, area, children }: PanelProps) {
  const headingId = useId();
  return (
    <section
      className={styles.panel}
      data-area={area}
      aria-labelledby={headingId}
    >
      <h2 id={headingId} className={styles.title}>
        {title}
      </h2>
      <div className={styles.body}>{children}</div>
    </section>
  );
}

export function EmptyState({ children }: { readonly children: ReactNode }) {
  return <p className={styles.empty}>{children}</p>;
}
