// SPDX-License-Identifier: Apache-2.0
import type { ReactNode } from "react";
import {
  Button,
  Dialog as AriaDialog,
  DialogTrigger,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import { useT } from "../i18n/useT.ts";
import controls from "./controls.module.css";
import styles from "./Dialog.module.css";

interface DialogProps {
  /** The element that opens the dialog, usually a Button. */
  readonly trigger: ReactNode;
  readonly title: string;
  readonly children: ReactNode;
  /** Extra actions before the close button. */
  readonly actions?: ReactNode;
  /**
   * The dialog's main action, after the close button. With it, the close
   * button turns into a plain "Cancel"-like button.
   */
  readonly primary?: ReactNode;
  readonly closeLabel?: string;
  /** `wide`: room for 64 characters of PEM per line (S-07-5). */
  readonly size?: "regular" | "wide";
}

/**
 * Modal dialog: dims the window to focus on one task (S-01b-15). Escape and
 * a click outside close it; focus returns to the trigger.
 */
export function Dialog({
  trigger,
  title,
  children,
  actions,
  primary,
  closeLabel,
  size = "regular",
}: DialogProps) {
  const t = useT();
  return (
    <DialogTrigger>
      {trigger}
      <ModalOverlay className={styles.overlay} isDismissable>
        <Modal className={styles.modal} data-size={size}>
          <AriaDialog className={styles.dialog}>
            <Heading slot="title" className={styles.title}>
              {title}
            </Heading>
            <div className={styles.body}>{children}</div>
            <div className={styles.actions}>
              {actions}
              <Button
                slot="close"
                className={
                  primary === undefined ? controls.primary : controls.button
                }
                autoFocus={primary === undefined}
              >
                {closeLabel ?? t("action.close")}
              </Button>
              {primary}
            </div>
          </AriaDialog>
        </Modal>
      </ModalOverlay>
    </DialogTrigger>
  );
}
