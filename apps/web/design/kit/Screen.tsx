// SPDX-License-Identifier: Apache-2.0
import type { ReactNode } from "react";
import { AppHeader } from "../../src/app/AppHeader.tsx";
import { Workspace } from "../../src/app/Workspace.tsx";
import styles from "./Screen.module.css";

interface ScreenProps {
  readonly children: ReactNode;
  readonly banner?: ReactNode;
  /** Layout variant from Screen.module.css, e.g. styles.wideDetails. */
  readonly layout?: "regular" | "wideDetails" | "tallFindings" | "comparison";
}

/** A mockup screen: the real header and workspace with mockup panes. */
export function Screen({ children, banner, layout = "regular" }: ScreenProps) {
  return (
    <div className={styles.screen}>
      <AppHeader />
      <Workspace
        banner={banner}
        {...(layout === "regular" ? {} : { className: styles[layout] })}
      >
        {children}
      </Workspace>
    </div>
  );
}
