// SPDX-License-Identifier: Apache-2.0
import type { ReactNode } from "react";
import styles from "./Workspace.module.css";

interface WorkspaceProps {
  /** The four panels; each places itself by its `area`. */
  readonly children: ReactNode;
  /** A notice above the panes, e.g. the worker error. */
  readonly banner?: ReactNode;
  /** Layout variants for mockups of later sprints (gallery only). */
  readonly className?: string;
  /** `comparison`: wider details for the comparison table (S-06-5). */
  readonly layout?: "regular" | "comparison";
}

/**
 * Workspace layout (architecture 2.4, S-01b-4): inventory on the left over
 * the full height, chain in the middle, details on the right, findings under
 * chain and details. Panes sit edge to edge, divided by hairlines.
 */
export function Workspace({
  children,
  banner,
  className,
  layout = "regular",
}: WorkspaceProps) {
  return (
    <div className={styles.wrapper}>
      {banner !== undefined && <div className={styles.banner}>{banner}</div>}
      <div
        className={[styles.workspace, className].filter(Boolean).join(" ")}
        data-layout={layout}
      >
        {children}
      </div>
    </div>
  );
}
