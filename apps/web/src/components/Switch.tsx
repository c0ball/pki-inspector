// SPDX-License-Identifier: Apache-2.0
import type { ReactNode } from "react";
import { SwitchButton, SwitchField } from "react-aria-components";
import styles from "./Switch.module.css";

interface SwitchProps {
  readonly children: ReactNode;
  readonly isSelected: boolean;
  readonly onChange: (isSelected: boolean) => void;
}

/**
 * An option that is on or off and takes effect at once (S-09-11). The track
 * fills with the accent colour and the label gains contrast when it is on,
 * so the state never relies on colour alone.
 */
export function Switch({ children, isSelected, onChange }: SwitchProps) {
  return (
    <SwitchField
      className={styles.field}
      isSelected={isSelected}
      onChange={onChange}
    >
      <SwitchButton className={styles.switch}>
        <span className={styles.track} aria-hidden>
          <span className={styles.thumb} />
        </span>
        {children}
      </SwitchButton>
    </SwitchField>
  );
}
