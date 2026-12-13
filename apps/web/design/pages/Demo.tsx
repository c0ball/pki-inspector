// SPDX-License-Identifier: Apache-2.0
import type { ReactNode } from "react";
import styles from "./pages.module.css";

/** One building block on a gallery page: a title, a note and a stage. */
export function Demo({
  title,
  note,
  children,
  wide = false,
}: {
  readonly title: string;
  readonly note?: string;
  readonly children: ReactNode;
  readonly wide?: boolean;
}) {
  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>{title}</h2>
      {note !== undefined && <p className={styles.note}>{note}</p>}
      <div className={wide ? styles.stageWide : styles.stage}>{children}</div>
    </section>
  );
}
