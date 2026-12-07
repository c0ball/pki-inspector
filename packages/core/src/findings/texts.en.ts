// SPDX-License-Identifier: Apache-2.0
import type { FindingCode } from "./catalog.ts";
import type { FindingText } from "./types.ts";

/** English finding texts: the reference catalog every other language must match. */
// eslint-disable-next-line @typescript-eslint/no-generated-empty-object-type -- the catalog is empty until sprint 2 adds the first codes
export const findingTextsEn = {} as const satisfies Record<
  FindingCode,
  FindingText
>;
