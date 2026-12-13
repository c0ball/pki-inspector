// SPDX-License-Identifier: Apache-2.0
import { ArrowSquareOutIcon } from "@phosphor-icons/react";
import { sourceParts, type FindingSource } from "@pki-inspector/core";
import { Fragment } from "react";
import { useT } from "../../i18n/useT.ts";
import styles from "./SourceLinks.module.css";

/**
 * The sources of a finding with links to look them up (V-07-2, S-07-6,
 * S-09-5). A link opens a new tab; the app itself makes no request.
 */
export function SourceLinks({
  sources,
}: {
  readonly sources: readonly FindingSource[];
}) {
  const t = useT();
  return (
    <>
      {sources.map((source, sourceIndex) => (
        <Fragment key={sourceIndex}>
          {sourceIndex > 0 && "; "}
          {sourceParts(source).map((part, index) =>
            part.kind === "text" ? (
              <span key={index}>{part.text}</span>
            ) : (
              <a
                key={index}
                className={styles.sourceLink}
                href={part.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={
                  part.section === undefined
                    ? t("findings.documentLink", { document: part.document })
                    : t("findings.sectionLink", {
                        document: part.document,
                        section: part.section,
                      })
                }
              >
                {part.text}
                <ArrowSquareOutIcon aria-hidden className={styles.external} />
              </a>
            ),
          )}
        </Fragment>
      ))}
    </>
  );
}
