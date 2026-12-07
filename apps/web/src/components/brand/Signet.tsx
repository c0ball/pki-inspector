// SPDX-License-Identifier: Apache-2.0
import styles from "./Signet.module.css";

/**
 * Signet (S-01b-16): a short spine with three nodes, root to leaf, in the
 * same drawing as the role symbols. The leaf carries the accent: it is the
 * certificate people usually come with.
 */
export function Signet() {
  return (
    <svg
      className={styles.signet}
      viewBox="0 0 20 20"
      fill="none"
      strokeWidth="1.75"
      strokeLinecap="round"
      aria-hidden
    >
      <path className={styles.line} d="M10 5.5v3.25M10 12.25v1.5" />
      <circle className={styles.root} cx="10" cy="3.5" r="2.5" />
      <circle className={styles.node} cx="10" cy="10.5" r="2" />
      <circle className={styles.leaf} cx="10" cy="16.5" r="2.5" />
    </svg>
  );
}
