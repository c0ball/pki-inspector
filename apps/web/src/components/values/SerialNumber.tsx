// SPDX-License-Identifier: Apache-2.0
import { useState } from "react";
import { useT } from "../../i18n/useT.ts";
import { SegmentedControl } from "../SegmentedControl.tsx";
import { hexLines, hexToDecimal } from "../format/hex.ts";
import { CopyButton } from "./CopyButton.tsx";
import styles from "./values.module.css";

interface SerialNumberProps {
  readonly label: string;
  readonly hex: string;
  /** Decimal form if already known; otherwise computed from hex. */
  readonly decimal?: string;
}

/** Serial number in hex or decimal; tools disagree on which they print. */
export function SerialNumber({ label, hex, decimal }: SerialNumberProps) {
  const t = useT();
  const [form, setForm] = useState<"hex" | "decimal">("hex");
  const text =
    form === "hex" ? hexLines(hex).join(" ") : (decimal ?? hexToDecimal(hex));
  return (
    <div className={styles.valueBlock}>
      <div className={styles.valueHead}>
        <span className={styles.valueLabel}>{label}</span>
        <SegmentedControl
          size="small"
          aria-label={t("value.numberFormat")}
          items={[
            { id: "hex", label: t("value.hex") },
            { id: "decimal", label: t("value.decimal") },
          ]}
          selected={form}
          onChange={setForm}
        />
        <CopyButton value={text} what={label} />
      </div>
      <p className={styles.mono}>
        <span className={styles.monoLine}>{text}</span>
      </p>
    </div>
  );
}
