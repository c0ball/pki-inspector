// SPDX-License-Identifier: Apache-2.0
import type { FindingCode, ObjectId } from "@pki-inspector/core";
import { Button } from "react-aria-components";
import { StatusMark } from "../../components/status/StatusMark.tsx";
import { useT } from "../../i18n/useT.ts";
import { useEngine } from "../../state/engine.ts";
import { useFindingFocus } from "../../state/findingFocus.ts";
import { usePreferences } from "../../state/preferences.ts";
import styles from "./AlgorithmMarks.module.css";
import { algorithmFindingsOf, markLabel } from "./marks.ts";

/**
 * Status marks for the algorithm findings of an object, next to its key or
 * signature in the details (S-09-8). A mark opens its finding.
 */
export function AlgorithmMarks({
  objectId,
  codes,
}: {
  readonly objectId: ObjectId;
  readonly codes: readonly FindingCode[];
}) {
  const t = useT();
  const locale = usePreferences((state) => state.locale);
  const snapshot = useEngine((state) => state.snapshot);
  const focus = useFindingFocus((state) => state.focus);
  const findings = algorithmFindingsOf(snapshot, objectId, codes);
  if (findings.length === 0) {
    return null;
  }
  return (
    <span className={styles.marks}>
      {findings.map((finding) => (
        <Button
          key={finding.code}
          className={styles.mark}
          onPress={() => {
            focus(finding.code, objectId);
          }}
        >
          <StatusMark
            state={finding.severity}
            label={markLabel(finding, t, locale)}
          />
        </Button>
      ))}
    </span>
  );
}
