// SPDX-License-Identifier: Apache-2.0
import { hexLines } from "../format/hex.ts";
import { CopyButton } from "./CopyButton.tsx";
import styles from "./values.module.css";

interface HexValueProps {
  readonly label: string;
  /** Hex string, with or without separators. */
  readonly value: string;
  /** Maximum bytes per line; lines are balanced (SHA-1: 10 + 10). */
  readonly bytesPerLine?: number;
}

/**
 * A labelled hex value such as a fingerprint or key identifier: byte pairs in
 * even lines, monospace, selectable as a whole, with a copy button.
 */
export function HexValue({ label, value, bytesPerLine = 16 }: HexValueProps) {
  const lines = hexLines(value, bytesPerLine);
  return (
    <div className={styles.valueBlock}>
      <div className={styles.valueHead}>
        <span className={styles.valueLabel}>{label}</span>
        <CopyButton value={lines.join(" ")} what={label} />
      </div>
      <p className={styles.mono}>
        {lines.map((line, index) => (
          <span key={index} className={styles.monoLine}>
            {line}
          </span>
        ))}
      </p>
    </div>
  );
}
