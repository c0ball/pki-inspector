// SPDX-License-Identifier: Apache-2.0
import { useEffect, useState } from "react";
import { ProgressBar } from "react-aria-components";
import styles from "./Loading.module.css";

interface LoadingProps {
  readonly label: string;
  /** Delay before anything shows, so fast work never flickers (S-01b-14). */
  readonly delayMs?: number;
}

/** Indeterminate progress that appears only if the work takes a moment. */
export function Loading({ label, delayMs = 300 }: LoadingProps) {
  const [visible, setVisible] = useState(delayMs === 0);
  useEffect(() => {
    if (delayMs === 0) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setVisible(true);
    }, delayMs);
    return () => {
      window.clearTimeout(timer);
    };
  }, [delayMs]);

  if (!visible) {
    return null;
  }
  return (
    <ProgressBar className={styles.loading} isIndeterminate aria-label={label}>
      <span className={styles.spinner} aria-hidden />
      <span className={styles.label}>{label}</span>
    </ProgressBar>
  );
}
