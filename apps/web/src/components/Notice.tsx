// SPDX-License-Identifier: Apache-2.0
import { XIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { Button } from "react-aria-components";
import { useT } from "../i18n/useT.ts";
import { StatusMark } from "./status/StatusMark.tsx";
import type { StatusState } from "./status/status.ts";
import styles from "./Notice.module.css";

interface NoticeProps {
  /** error, warning, info or ok; privateKey for the key notice. */
  readonly state: Extract<
    StatusState,
    "error" | "warning" | "info" | "ok" | "privateKey"
  >;
  readonly title: string;
  readonly children?: ReactNode;
  /** One action, e.g. a button. */
  readonly action?: ReactNode;
  readonly onDismiss?: () => void;
  /** `alert` for problems that need attention now, `note` otherwise. */
  readonly role?: "alert" | "note";
}

/**
 * A notice inside a pane or above the workspace: the key notice, the worker
 * error. Says what happened and what to do; never apologises.
 */
export function Notice({
  state,
  title,
  children,
  action,
  onDismiss,
  role = "note",
}: NoticeProps) {
  const t = useT();
  return (
    <div className={styles.notice} data-state={state} role={role}>
      <StatusMark state={state} variant="symbol" label={title} />
      <div className={styles.text}>
        <p className={styles.title}>{title}</p>
        {children !== undefined && (
          <div className={styles.body}>{children}</div>
        )}
      </div>
      {(action !== undefined || onDismiss !== undefined) && (
        <div className={styles.tools}>
          {action}
          {onDismiss !== undefined && (
            <Button
              className={styles.dismiss}
              aria-label={t("action.dismiss")}
              onPress={onDismiss}
            >
              <XIcon weight="bold" aria-hidden />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
