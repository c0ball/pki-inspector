// SPDX-License-Identifier: Apache-2.0
import { ArrowSquareOutIcon, BrowsersIcon } from "@phosphor-icons/react";
import { useT } from "../../i18n/useT.ts";
import { StartBlockedPage } from "./StartBlockedPage.tsx";
import styles from "./StartBlockedPage.module.css";

interface FramedPageProps {
  /** Address of this page, opened directly by the link. */
  readonly href: string;
}

/**
 * Shown instead of the app inside a frame (S-08-4). Static hosts such as
 * GitHub Pages send no frame-ancestors header, so the app guards itself.
 */
export function FramedPage({ href }: FramedPageProps) {
  const t = useT();
  return (
    <StartBlockedPage
      icon={BrowsersIcon}
      title={t("framed.title")}
      body={t("framed.body")}
      fix={
        // A new tab, because frames are often not allowed to navigate the top window.
        <a href={href} target="_blank" rel="noopener noreferrer">
          {t("framed.open")}
          <ArrowSquareOutIcon aria-hidden className={styles.external} />
        </a>
      }
    />
  );
}
