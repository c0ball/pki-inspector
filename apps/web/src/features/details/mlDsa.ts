// SPDX-License-Identifier: Apache-2.0
import { mlDsaParameters } from "@pki-inspector/core";
import type { Field } from "../../components/values/Fields.tsx";
import type { Locale } from "../../i18n/i18n.ts";
import type { Translate } from "../inventory/objects.ts";

/**
 * Security category and sizes of an ML-DSA key (S-10-6); empty for any other
 * algorithm.
 */
export function mlDsaFields(
  oid: string | undefined,
  t: Translate,
  locale: Locale,
): Field[] {
  const parameters = oid === undefined ? undefined : mlDsaParameters(oid);
  if (parameters === undefined) {
    return [];
  }
  const bytes = new Intl.NumberFormat(locale === "de" ? "de-DE" : "en-GB");
  return [
    {
      label: t("details.securityCategory"),
      value: t("details.securityCategoryValue", {
        category: parameters.category,
      }),
    },
    {
      label: t("details.sizes"),
      value: t("details.sizesValue", {
        publicKey: bytes.format(parameters.publicKey),
        signature: bytes.format(parameters.signature),
      }),
    },
  ];
}
