// SPDX-License-Identifier: Apache-2.0
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { Signet } from "../../components/brand/Signet.tsx";
import { useT } from "../../i18n/useT.ts";
import { LanguageSwitch } from "../preferences/PreferenceSwitches.tsx";
import { useApplyPreferences } from "../preferences/useApplyPreferences.ts";
import styles from "./StartBlockedPage.module.css";

interface StartBlockedPageProps {
  readonly icon: Icon;
  readonly title: string;
  readonly body: string;
  /** What the user can do, set apart below the explanation. */
  readonly fix: ReactNode;
}

/** Full page shown instead of the app when it must not start. */
export function StartBlockedPage({
  icon: IconComponent,
  title,
  body,
  fix,
}: StartBlockedPageProps) {
  useApplyPreferences();
  const t = useT();
  return (
    <main className={styles.page}>
      <div className={styles.content}>
        <p className={styles.brand}>
          <Signet />
          <span>{t("app.name")}</span>
        </p>
        <IconComponent className={styles.icon} aria-hidden />
        <h1 className={styles.title}>{title}</h1>
        <p>{body}</p>
        <p className={styles.fix}>{fix}</p>
        <div className={styles.switch}>
          <LanguageSwitch />
        </div>
      </div>
    </main>
  );
}
