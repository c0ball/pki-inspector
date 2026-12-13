// SPDX-License-Identifier: Apache-2.0

// Public API of @pki-inspector/core. Hosts import only from here.

export { createEngine, defaultEngineLimits } from "./engine.ts";
export type { Engine, EngineLimits, EngineOptions } from "./engine.ts";

export type { CryptoBackend, DigestAlgorithm } from "./crypto/types.ts";
export type { CsrExtraction } from "./csr/extract.ts";
export type { CsrConfig, CsrConfigNote } from "./csr/config.ts";
export { CSR_EXTENSIONS } from "./csr/build.ts";

export { emptySnapshot } from "./model/snapshot.ts";
export type { Snapshot } from "./model/snapshot.ts";
export type * from "./model/ids.ts";
export type * from "./model/inputs.ts";
export type * from "./model/objects.ts";
export type * from "./model/graph.ts";
export type * from "./model/comparison.ts";

export { findingDefinitions, findingDefinition } from "./findings/catalog.ts";
export type { Finding, FindingCode } from "./findings/catalog.ts";
export type * from "./findings/types.ts";
export { sourceParts } from "./findings/links.ts";
export type { SourcePart } from "./findings/links.ts";
export { findingTextsEn } from "./findings/texts.en.ts";
export { findingTextsDe } from "./findings/texts.de.ts";

export { knownOids, oidEntry, oidName } from "./oid/oids.ts";
export type { OidEntry, OidGroup } from "./oid/oids.ts";
export { oidTextsEn } from "./oid/texts.en.ts";
export { oidTextsDe } from "./oid/texts.de.ts";
export { EXPIRES_SOON_DAYS, validityAt } from "./analysis/validity.ts";
export { mlDsaParameters } from "./crypto/mldsaParameters.ts";
export type { MlDsaParameters } from "./crypto/mldsaParameters.ts";
export {
  ALGORITHM_GUIDANCE_DATE,
  CHROME_P256_CA_DISTRUST,
  WINDOWS_P256_ROOT_REMOVAL,
} from "./analysis/algorithms.ts";
export type { Validity, ValidityState } from "./analysis/validity.ts";
