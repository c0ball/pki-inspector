// SPDX-License-Identifier: Apache-2.0
import { InfoIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import {
  Button,
  Dialog,
  DialogTrigger,
  Heading,
  Popover,
} from "react-aria-components";
import controls from "./controls.module.css";
import styles from "./InfoPopover.module.css";

interface InfoPopoverProps {
  /** Accessible name of the button, e.g. "Explain precautionary checks". */
  readonly label: string;
  /** Heading of the popover. */
  readonly title: string;
  readonly children: ReactNode;
}

/**
 * An info symbol that opens a short explanation next to a control
 * (S-09-11). Non-modal: Escape or a click outside closes it.
 */
export function InfoPopover({ label, title, children }: InfoPopoverProps) {
  return (
    <DialogTrigger>
      <Button className={controls.icon} aria-label={label}>
        <InfoIcon aria-hidden />
      </Button>
      <Popover className={styles.popover} placement="bottom end" offset={6}>
        <Dialog className={styles.dialog}>
          <Heading slot="title" className={styles.title}>
            {title}
          </Heading>
          {children}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
