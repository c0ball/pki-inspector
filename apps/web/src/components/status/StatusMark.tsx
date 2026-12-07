// SPDX-License-Identifier: Apache-2.0
import {
  CheckCircleIcon,
  CircleDashedIcon,
  ClockCountdownIcon,
  InfoIcon,
  KeyIcon,
  QuestionIcon,
  WarningIcon,
  XCircleIcon,
  type Icon,
} from "@phosphor-icons/react";
import { useT } from "../../i18n/useT.ts";
import { statusFamily, statusLabelKey, type StatusState } from "./status.ts";
import styles from "./StatusMark.module.css";

const icons: Readonly<Record<StatusState, Icon>> = {
  error: XCircleIcon,
  warning: WarningIcon,
  info: InfoIcon,
  ok: CheckCircleIcon,
  unverifiable: QuestionIcon,
  placeholder: CircleDashedIcon,
  expiring: ClockCountdownIcon,
  privateKey: KeyIcon,
};

interface StatusMarkProps {
  readonly state: StatusState;
  /** Visible text; defaults to the state's name. */
  readonly label?: string;
  /**
   * - `inline`: symbol and text in the status colour, for lists and meta lines
   * - `badge`: symbol and text on a tinted surface, for headers and summaries
   * - `symbol`: symbol only; the label stays for screen readers and as tooltip
   */
  readonly variant?: "inline" | "badge" | "symbol";
  /** Symbol only, hidden from screen readers: the text next to it says it. */
  readonly decorative?: boolean;
}

/** A status is never shown by colour alone: symbol and text always come with it. */
export function StatusMark({
  state,
  label,
  variant = "inline",
  decorative = false,
}: StatusMarkProps) {
  const t = useT();
  const text = label ?? t(statusLabelKey[state]);
  const Symbol = icons[state];
  const weight = state === "placeholder" ? "bold" : "fill";
  if (variant === "symbol" && decorative) {
    return (
      <span
        className={styles.symbolOnly}
        data-family={statusFamily[state]}
        aria-hidden
      >
        <Symbol className={styles.icon} weight={weight} />
      </span>
    );
  }
  if (variant === "symbol") {
    return (
      <span
        className={styles.symbolOnly}
        data-family={statusFamily[state]}
        title={text}
      >
        <Symbol className={styles.icon} weight={weight} aria-hidden />
        <span className={styles.visuallyHidden}>{text}</span>
      </span>
    );
  }
  return (
    <span
      className={variant === "badge" ? styles.badge : styles.inline}
      data-family={statusFamily[state]}
    >
      <Symbol className={styles.icon} weight={weight} aria-hidden />
      <span className={styles.label}>{text}</span>
    </span>
  );
}
