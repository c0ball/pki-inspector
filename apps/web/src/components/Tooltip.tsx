// SPDX-License-Identifier: Apache-2.0
import type { ReactNode } from "react";
import {
  OverlayArrow,
  Tooltip as AriaTooltip,
  TooltipTrigger,
} from "react-aria-components";
import styles from "./Tooltip.module.css";

interface TooltipProps {
  readonly content: ReactNode;
  /** A single focusable element, usually a React Aria Button. */
  readonly children: ReactNode;
  readonly placement?: "top" | "bottom" | "start" | "end";
}

/**
 * Short text for a control on hover and keyboard focus. Never the only place
 * for information the user needs: the control's accessible name carries it.
 */
export function Tooltip({
  content,
  children,
  placement = "bottom",
}: TooltipProps) {
  return (
    <TooltipTrigger delay={500} closeDelay={100}>
      {children}
      <AriaTooltip className={styles.tooltip} placement={placement} offset={6}>
        <OverlayArrow className={styles.arrow}>
          <svg width={8} height={8} viewBox="0 0 8 8" aria-hidden>
            <path d="M0 0 L4 4 L8 0" />
          </svg>
        </OverlayArrow>
        {content}
      </AriaTooltip>
    </TooltipTrigger>
  );
}
