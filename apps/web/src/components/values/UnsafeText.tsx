// SPDX-License-Identifier: Apache-2.0
import { useT } from "../../i18n/useT.ts";
import { segmentUnsafe } from "../format/unsafe.ts";
import styles from "./values.module.css";

/**
 * Renders an untrusted string (names, SANs, labels from certificates).
 * Control, direction-changing and invisible characters appear as visible
 * marks such as ⟨U+202E⟩ and are never applied; the text is isolated from
 * its surroundings, so it cannot reorder the interface around it.
 */
export function UnsafeText({ value }: { readonly value: string }) {
  const t = useT();
  const segments = segmentUnsafe(value);
  return (
    <bdi className={styles.untrusted} dir="ltr">
      {segments.map((segment, index) =>
        segment.kind === "text" ? (
          // Segments never change order; the index is a stable key.
          <span key={index}>{segment.text}</span>
        ) : (
          <abbr
            key={index}
            className={styles.unsafeMark}
            title={t("value.unsafeChar", {
              code: segment.code,
              name: segment.name,
            })}
          >
            {segment.code}
          </abbr>
        ),
      )}
    </bdi>
  );
}
