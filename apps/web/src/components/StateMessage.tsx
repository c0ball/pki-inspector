// SPDX-License-Identifier: Apache-2.0
import type { ReactNode } from "react";
import styles from "./StateMessage.module.css";

interface StateMessageProps {
  /** Short heading; optional for small panes. */
  readonly title?: string;
  readonly children: ReactNode;
  /** A symbol or illustration above the text. */
  readonly icon?: ReactNode;
  /** One clear next step. */
  readonly action?: ReactNode;
}

/**
 * Empty state: says what will appear here and how to get there. An empty
 * pane is an invitation to act, not a mood.
 */
export function EmptyState({
  title,
  children,
  icon,
  action,
}: StateMessageProps) {
  return (
    <div className={styles.state} data-kind="empty">
      {icon !== undefined && <div className={styles.icon}>{icon}</div>}
      {title !== undefined && <p className={styles.title}>{title}</p>}
      <p className={styles.body}>{children}</p>
      {action !== undefined && <div className={styles.action}>{action}</div>}
    </div>
  );
}

/**
 * Error state inside a pane: what went wrong and how to fix it, without
 * apology and without vague wording.
 */
export function ErrorState({
  title,
  children,
  icon,
  action,
}: StateMessageProps) {
  return (
    <div className={styles.state} data-kind="error" role="alert">
      {icon !== undefined && <div className={styles.icon}>{icon}</div>}
      {title !== undefined && <p className={styles.title}>{title}</p>}
      <p className={styles.body}>{children}</p>
      {action !== undefined && <div className={styles.action}>{action}</div>}
    </div>
  );
}
