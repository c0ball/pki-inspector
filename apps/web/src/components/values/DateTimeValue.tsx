// SPDX-License-Identifier: Apache-2.0
import { usePreferences } from "../../state/preferences.ts";
import { formatDateTime, formatRelative } from "../format/date.ts";
import styles from "./values.module.css";

interface DateTimeValueProps {
  /** ISO 8601 timestamp. */
  readonly value: string;
  /** Check time (E11); the relative part is measured from here. */
  readonly checkTime: string;
}

/** Absolute time in UTC with the distance to the check time behind it. */
export function DateTimeValue({ value, checkTime }: DateTimeValueProps) {
  const locale = usePreferences((state) => state.locale);
  return (
    <time dateTime={value}>
      {formatDateTime(value, locale)}
      <span className={styles.relative}>
        {" "}
        ({formatRelative(value, checkTime, locale)})
      </span>
    </time>
  );
}
