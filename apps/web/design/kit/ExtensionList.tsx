// SPDX-License-Identifier: Apache-2.0
/**
 * Extensions of a certificate or the requested extensions of a CSR: name,
 * criticality, OID and readable values, or why they cannot be read.
 */
import { Notice } from "../../src/components/Notice.tsx";
import type { MockExtension } from "../fixtures/types.ts";
import { useBilingual, type Bilingual } from "./copy.ts";
import styles from "./CertificateDetails.module.css";

const copy: Bilingual<"critical" | "unreadable"> = {
  en: { critical: "critical", unreadable: "This extension cannot be read" },
  de: {
    critical: "kritisch",
    unreadable: "Diese Erweiterung lässt sich nicht lesen",
  },
};

export function ExtensionList({
  extensions,
}: {
  readonly extensions: readonly MockExtension[];
}) {
  const { c, locale } = useBilingual(copy);
  return (
    <ul className={styles.extensions}>
      {extensions.map((extension) => (
        <li key={extension.oid} className={styles.extension}>
          <div className={styles.extensionHead}>
            <span className={styles.extensionName}>{extension.name}</span>
            {extension.critical && (
              <span className={styles.critical}>{c("critical")}</span>
            )}
            <code className={styles.oid}>{extension.oid}</code>
          </div>
          {extension.values === null ? (
            <Notice state="warning" title={c("unreadable")}>
              {extension.error?.[locale]}
            </Notice>
          ) : (
            <ul className={styles.extensionValues}>
              {extension.values.map((value) => (
                <li key={value}>{value}</li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}
