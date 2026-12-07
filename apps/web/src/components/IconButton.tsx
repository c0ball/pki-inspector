// SPDX-License-Identifier: Apache-2.0
import type { ReactNode } from "react";
import { Button } from "react-aria-components";
import { Tooltip } from "./Tooltip.tsx";
import controls from "./controls.module.css";

interface IconButtonProps {
  /** Accessible name and tooltip text. */
  readonly label: string;
  readonly icon: ReactNode;
  readonly onPress?: () => void;
  readonly isDisabled?: boolean;
}

/** A symbol-only button; its label is the tooltip and the accessible name. */
export function IconButton({
  label,
  icon,
  onPress,
  isDisabled,
}: IconButtonProps) {
  return (
    <Tooltip content={label}>
      <Button
        className={controls.icon}
        aria-label={label}
        onPress={onPress}
        isDisabled={isDisabled}
      >
        {icon}
      </Button>
    </Tooltip>
  );
}
