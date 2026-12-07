// SPDX-License-Identifier: Apache-2.0
import { useId, type ReactNode } from "react";
import styles from "./Panel.module.css";

export type PanelArea = "input" | "graph" | "details" | "findings";

interface PanelProps {
  readonly title: string;
  readonly area: PanelArea;
  /** Short status next to the title, e.g. "1 path, root missing". */
  readonly detail?: ReactNode;
  /** Controls at the end of the header. */
  readonly tools?: ReactNode;
  /** The inventory sits on the window colour; the other panes on the surface. */
  readonly tone?: "surface" | "window";
  readonly children: ReactNode;
}

/**
 * A labelled region of the workspace. Panes sit edge to edge, divided by
 * hairlines; the header floats over scrolling content as a translucent
 * material (S-01b-15).
 */
export function Panel({
  title,
  area,
  detail,
  tools,
  tone = "surface",
  children,
}: PanelProps) {
  const headingId = useId();
  return (
    <section
      className={styles.panel}
      data-area={area}
      data-tone={tone}
      aria-labelledby={headingId}
    >
      <div className={styles.header}>
        <h2 id={headingId} className={styles.title}>
          {title}
        </h2>
        {detail !== undefined && (
          <span className={styles.detail}>{detail}</span>
        )}
        {tools !== undefined && <div className={styles.tools}>{tools}</div>}
      </div>
      <div className={styles.body}>{children}</div>
    </section>
  );
}

export { EmptyState } from "./StateMessage.tsx";
