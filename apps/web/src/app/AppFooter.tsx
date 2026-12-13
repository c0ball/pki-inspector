// SPDX-License-Identifier: Apache-2.0
import { useT } from "../i18n/useT.ts";
import styles from "./AppFooter.module.css";

/**
 * The commit as GitHub abbreviates it, or `null` when the build does not
 * know it ("unknown"). The About dialog shows 12 characters.
 */
export function shortCommit(commit: string): string | null {
  return /^[0-9a-f]{7,40}$/u.test(commit) ? commit.slice(0, 7) : null;
}

/** Version and commit of the running build, across the window's foot. */
export function AppFooter() {
  const t = useT();
  const commit = shortCommit(__APP_COMMIT__);
  return (
    <footer className={styles.footer}>
      <p className={styles.build}>
        {t("footer.version", { version: __APP_VERSION__ })}
        {commit !== null && (
          <>
            {" ("}
            <code>{commit}</code>
            {")"}
          </>
        )}
      </p>
    </footer>
  );
}
