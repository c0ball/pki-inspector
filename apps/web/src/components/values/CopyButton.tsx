// SPDX-License-Identifier: Apache-2.0
import { CheckIcon, CopyIcon, XIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { Button } from "react-aria-components";
import { useT } from "../../i18n/useT.ts";
import styles from "./values.module.css";

type CopyState = "idle" | "copied" | "failed";

interface CopyButtonProps {
  /** Text placed on the clipboard. */
  readonly value: string;
  /** What is copied, e.g. "SHA-256 fingerprint"; used in the label. */
  readonly what: string;
}

/**
 * Copies a value and confirms it in place for a moment (S-01b-14). The
 * confirmation is also announced to screen readers.
 */
export function CopyButton({ value, what }: CopyButtonProps) {
  const t = useT();
  const [state, setState] = useState<CopyState>("idle");
  const timer = useRef<number | undefined>(undefined);

  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
    },
    [],
  );

  const settle = (next: CopyState): void => {
    setState(next);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setState("idle");
    }, 1400);
  };

  const label = t("value.copy", { what });
  return (
    <>
      <Button
        className={styles.copyButton}
        aria-label={label}
        data-state={state}
        onPress={() => {
          navigator.clipboard.writeText(value).then(
            () => {
              settle("copied");
            },
            () => {
              settle("failed");
            },
          );
        }}
      >
        {state === "copied" ? (
          <CheckIcon weight="bold" aria-hidden />
        ) : state === "failed" ? (
          <XIcon weight="bold" aria-hidden />
        ) : (
          <CopyIcon aria-hidden />
        )}
      </Button>
      <span className={styles.visuallyHidden} role="status">
        {state === "copied"
          ? t("value.copied")
          : state === "failed"
            ? t("value.copyFailed")
            : ""}
      </span>
    </>
  );
}
