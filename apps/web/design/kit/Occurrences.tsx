// SPDX-License-Identifier: Apache-2.0
/**
 * "Found in": every input and location an object came from (S-03-17). The
 * same object from three sources is one object with three lines.
 */
import { FileTextIcon } from "@phosphor-icons/react";
import { Section } from "../../src/components/values/Fields.tsx";
import { UnsafeText } from "../../src/components/values/UnsafeText.tsx";
import type { MockOccurrence } from "../fixtures/types.ts";
import { useBilingual, type Bilingual } from "./copy.ts";
import styles from "./ObjectDetails.module.css";

const copy: Bilingual<"foundIn"> = {
  en: { foundIn: "Found in" },
  de: { foundIn: "Gefunden in" },
};

export function Occurrences({
  occurrences,
}: {
  readonly occurrences: readonly MockOccurrence[];
}) {
  const { c } = useBilingual(copy);
  return (
    <Section title={c("foundIn")}>
      <ul className={styles.occurrences}>
        {occurrences.map((occurrence) => (
          <li
            key={`${occurrence.input}/${occurrence.location}`}
            className={styles.occurrence}
          >
            <FileTextIcon aria-hidden className={styles.occurrenceIcon} />
            <span className={styles.occurrenceInput}>
              <UnsafeText value={occurrence.input} />
            </span>
            <span className={styles.occurrenceLocation}>
              <UnsafeText value={occurrence.location} />
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}
