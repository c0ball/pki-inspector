// SPDX-License-Identifier: Apache-2.0
import type { ReactNode } from "react";
import styles from "./values.module.css";

export interface Field {
  readonly label: ReactNode;
  readonly value: ReactNode;
  /** Monospace label, e.g. RDN types such as CN or O. */
  readonly monoLabel?: boolean;
}

/** Label–value pairs in two aligned columns. */
export function Fields({ fields }: { readonly fields: readonly Field[] }) {
  return (
    <dl className={styles.fields}>
      {fields.map((field, index) => (
        <div key={index} className={styles.fieldRow}>
          <dt
            className={field.monoLabel === true ? styles.monoLabel : undefined}
          >
            {field.label}
          </dt>
          <dd>{field.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A titled group of fields inside the details pane. */
export function Section({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <section className={styles.section}>
      <h4 className={styles.sectionTitle}>{title}</h4>
      {children}
    </section>
  );
}
