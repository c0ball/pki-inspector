// SPDX-License-Identifier: Apache-2.0
/**
 * The check time (S-03-6): date and time in UTC, or back to "now". Not
 * stored; the findings and the traffic light follow it at once.
 */
import {
  CalendarBlankIcon,
  CaretLeftIcon,
  CaretRightIcon,
} from "@phosphor-icons/react";
import {
  parseAbsolute,
  toCalendarDate,
  toTime,
  type CalendarDate,
  type Time,
} from "@internationalized/date";
import { useState } from "react";
import {
  Button,
  Calendar,
  CalendarCell,
  CalendarGrid,
  DateInput,
  DateSegment,
  Heading,
  Label,
  TimeField,
} from "react-aria-components";
import controls from "../../components/controls.module.css";
import { Dialog } from "../../components/Dialog.tsx";
import { formatDateTime } from "../../components/format/date.ts";
import { useT } from "../../i18n/useT.ts";
import { useEngine } from "../../state/engine.ts";
import { usePreferences } from "../../state/preferences.ts";
import inventoryStyles from "./Inventory.module.css";
import styles from "./CheckTimeDialog.module.css";

function toIso(date: CalendarDate, time: Time): string {
  const pad = (value: number, length = 2) =>
    String(value).padStart(length, "0");
  return `${pad(date.year, 4)}-${pad(date.month)}-${pad(date.day)}T${pad(time.hour)}:${pad(time.minute)}:00Z`;
}

export function CheckTimeDialog() {
  const t = useT();
  const locale = usePreferences((state) => state.locale);
  const time = useEngine((state) => state.snapshot.validationTime);
  const setValidationTime = useEngine((state) => state.setValidationTime);
  const current = parseAbsolute(time, "UTC");
  const [date, setDate] = useState<CalendarDate>(toCalendarDate(current));
  const [clock, setClock] = useState<Time>(toTime(current));
  return (
    <Dialog
      title={t("checkTime.title")}
      trigger={
        <Button
          className={inventoryStyles.checkTime}
          onPress={() => {
            const now = parseAbsolute(
              useEngine.getState().snapshot.validationTime,
              "UTC",
            );
            setDate(toCalendarDate(now));
            setClock(toTime(now));
          }}
        >
          <CalendarBlankIcon aria-hidden />
          {t("inventory.checkAt", { date: formatDateTime(time, locale) })}
        </Button>
      }
      closeLabel={t("action.cancel")}
      actions={
        <Button
          slot="close"
          className={controls.quiet}
          onPress={() => void setValidationTime(null)}
        >
          {t("checkTime.now")}
        </Button>
      }
      primary={
        <Button
          slot="close"
          className={controls.primary}
          onPress={() => void setValidationTime(toIso(date, clock))}
        >
          {t("checkTime.apply")}
        </Button>
      }
    >
      <p className={styles.body}>{t("checkTime.body")}</p>
      <div className={styles.fields}>
        <Calendar
          aria-label={t("checkTime.date")}
          className={styles.calendar}
          value={date}
          onChange={setDate}
        >
          <header className={styles.calendarHead}>
            <Button slot="previous" className={controls.icon}>
              <CaretLeftIcon aria-hidden />
            </Button>
            <Heading className={styles.month} />
            <Button slot="next" className={controls.icon}>
              <CaretRightIcon aria-hidden />
            </Button>
          </header>
          <CalendarGrid className={styles.grid}>
            {(day) => <CalendarCell date={day} className={styles.cell} />}
          </CalendarGrid>
        </Calendar>
        <TimeField
          className={styles.time}
          value={clock}
          onChange={(value) => {
            if (value !== null) {
              setClock(value);
            }
          }}
          hourCycle={24}
        >
          <Label className={styles.label}>{t("checkTime.time")}</Label>
          <DateInput className={styles.input}>
            {(segment) => (
              <DateSegment segment={segment} className={styles.segment} />
            )}
          </DateInput>
        </TimeField>
      </div>
    </Dialog>
  );
}
