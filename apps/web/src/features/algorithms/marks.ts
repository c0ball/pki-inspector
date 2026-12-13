// SPDX-License-Identifier: Apache-2.0
/**
 * Algorithm findings where the key is shown (S-09-8): a short label for the
 * status mark in the details and at the chain node.
 */
import {
  CHROME_P256_CA_DISTRUST,
  type Finding,
  type FindingCode,
  type ObjectId,
  type Snapshot,
} from "@pki-inspector/core";
import { formatDate } from "../../components/format/date.ts";
import type { Locale } from "../../i18n/i18n.ts";
import type { Translate } from "../inventory/objects.ts";

/** Findings about the key; SHA-1 is about the signature. */
export const KEY_CODES: readonly FindingCode[] = [
  "ALG.CA_KEY_P256_DISTRUST",
  "ALG.RSA_KEY_TOO_SMALL",
  "ALG.KEY_UNDER_SUSPICION",
  "ALG.QUANTUM_DEADLINE",
];
export const SIGNATURE_CODES: readonly FindingCode[] = ["ALG.SIGNATURE_SHA1"];

export function algorithmFindingsOf(
  snapshot: Snapshot,
  objectId: ObjectId,
  codes: readonly FindingCode[],
): Finding[] {
  return snapshot.findings.filter(
    (finding) =>
      codes.includes(finding.code) &&
      finding.refs.some((ref) => ref.kind === "object" && ref.id === objectId),
  );
}

export function markLabel(
  finding: Finding,
  t: Translate,
  locale: Locale,
): string {
  switch (finding.code) {
    case "ALG.CA_KEY_P256_DISTRUST":
      return t("algMark.p256Ca", {
        date: formatDate(CHROME_P256_CA_DISTRUST, locale),
      });
    case "ALG.RSA_KEY_TOO_SMALL":
      return t("algMark.rsaTooSmall");
    case "ALG.SIGNATURE_SHA1":
      return t("algMark.weakSignature");
    case "ALG.KEY_UNDER_SUSPICION":
      return t("algMark.suspected");
    case "ALG.QUANTUM_DEADLINE":
      return t("algMark.quantumDeadline", {
        deadline: finding.params.deadline ?? "",
      });
    default:
      return finding.code;
  }
}
