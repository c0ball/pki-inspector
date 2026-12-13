// SPDX-License-Identifier: Apache-2.0
/**
 * Rules on key and signature algorithms (sprint 9). Three always apply: P-256
 * keys at CAs (S-09-2), RSA below 2048 bits and SHA-1 or MD5 signatures
 * (S-09-4). Two apply only while the precautionary checks are on: curves the
 * NSA advisory lists for inventory (S-09-3, one finding per key, S-09-9) and
 * the NIST IR 8547 deadlines for classical keys.
 *
 * The dates below come from announcements and guidance, not from standards.
 * When they change, a patch release updates them together with
 * ALGORITHM_GUIDANCE_DATE (S-09-6).
 */
import {
  findingDefinition,
  type Finding,
  type FindingCode,
} from "../findings/catalog.ts";
import type { FindingRef } from "../findings/types.ts";
import type {
  InventoryObject,
  KeyAlgorithm,
  PkiObject,
  PublicKeyInfo,
} from "../model/objects.ts";

/** Status of the algorithm guidance this release carries (S-09-6). */
export const ALGORITHM_GUIDANCE_DATE = "2026-12-13";

/** Chrome stops trusting P-256 CA keys in publicly trusted chains. */
export const CHROME_P256_CA_DISTRUST = "2027-03-15T00:00:00Z";
/** Windows removes P-256 roots; Edge follows on the Chrome date. */
export const WINDOWS_P256_ROOT_REMOVAL = "2027-02-23T00:00:00Z";
/** NIST IR 8547: classical keys deprecated after 2030, disallowed after 2035. */
export const NIST_DEPRECATED_FROM = "2031-01-01T00:00:00Z";
export const NIST_DISALLOWED_FROM = "2036-01-01T00:00:00Z";

/** Curves the NSA advisory does not ask to replace (S-09-3). */
const UNSUSPECTED_CURVES: ReadonlySet<string> = new Set(["P-384", "P-521"]);
const CLASSICAL: ReadonlySet<KeyAlgorithm> = new Set([
  "rsa",
  "ec",
  "ed25519",
  "ed448",
  "dsa",
]);
const WEAK_HASHES: ReadonlySet<string> = new Set(["SHA-1", "MD5"]);

export interface AlgorithmRuleInput {
  readonly objects: readonly InventoryObject[];
  /** Check time, ISO 8601. */
  readonly time: string;
  readonly precautionary: boolean;
}

function finding(
  code: FindingCode,
  refs: readonly FindingRef[],
  params: Readonly<Record<string, string | number>> = {},
): Finding {
  return { code, severity: findingDefinition(code).severity, refs, params };
}

const objectRef = (object: PkiObject): FindingRef => ({
  kind: "object",
  id: object.id,
});

/** Objects the parser could read; unreadable ones carry no key. */
const isParsed = (object: InventoryObject): object is PkiObject =>
  !("parseError" in object);

/** The public key of an object, or `null` when it has none (encrypted keys). */
const publicKeyOf = (object: PkiObject): PublicKeyInfo | null =>
  object.publicKey;

/** Algorithm and curve or size, also for keys without a public half. */
function keyFacts(
  object: PkiObject,
): { algorithm: KeyAlgorithm; curve?: string; bits?: number } | null {
  const key = publicKeyOf(object);
  if (key !== null) {
    return {
      algorithm: key.algorithm,
      ...(key.ec === undefined ? {} : { curve: key.ec.curve }),
      ...(key.rsa === undefined ? {} : { bits: key.rsa.bits }),
    };
  }
  if (object.kind === "private-key") {
    return {
      algorithm: object.algorithm,
      ...(object.params.curve === undefined
        ? {}
        : { curve: object.params.curve }),
      ...(object.params.bits === undefined ? {} : { bits: object.params.bits }),
    };
  }
  return null;
}

/** Curve name as shown: P-256, brainpoolP256r1, Ed25519 … */
function suspectedCurve(
  facts: ReturnType<typeof keyFacts>,
): string | undefined {
  if (facts === null) {
    return undefined;
  }
  if (facts.algorithm === "ed25519") {
    return "Ed25519";
  }
  if (facts.algorithm === "ed448") {
    return "Ed448";
  }
  if (facts.algorithm === "ec" && facts.curve !== undefined) {
    return UNSUSPECTED_CURVES.has(facts.curve) ? undefined : facts.curve;
  }
  return undefined;
}

const state = (time: string, from: string): "upcoming" | "in-effect" =>
  Date.parse(time) >= Date.parse(from) ? "in-effect" : "upcoming";

function p256AtCa(object: PkiObject, time: string): Finding | null {
  if (object.kind !== "certificate" && object.kind !== "csr") {
    return null;
  }
  if (
    object.summary.isCA !== true ||
    object.publicKey.algorithm !== "ec" ||
    object.publicKey.ec?.curve !== "P-256"
  ) {
    return null;
  }
  const role =
    object.kind === "csr"
      ? "csr"
      : object.summary.selfIssued
        ? "root"
        : "intermediate";
  return finding("ALG.CA_KEY_P256_DISTRUST", [objectRef(object)], {
    role,
    chrome: state(time, CHROME_P256_CA_DISTRUST),
    microsoft: state(time, WINDOWS_P256_ROOT_REMOVAL),
    asOf: ALGORITHM_GUIDANCE_DATE,
  });
}

function rsaTooSmall(object: PkiObject): Finding | null {
  const facts = keyFacts(object);
  if (facts?.algorithm !== "rsa" || facts.bits === undefined) {
    return null;
  }
  return facts.bits < 2048
    ? finding("ALG.RSA_KEY_TOO_SMALL", [objectRef(object)], {
        bits: facts.bits,
      })
    : null;
}

function weakSignature(object: PkiObject): Finding | null {
  if (object.kind !== "certificate" && object.kind !== "csr") {
    return null;
  }
  // Clients do not check the signature of a self-signed root (S-09-4).
  if (
    object.kind === "certificate" &&
    object.summary.selfIssued &&
    object.summary.isCA === true
  ) {
    return null;
  }
  const algorithm = object.signatureAlgorithm;
  const hash = algorithm.hash ?? algorithm.pss?.hash;
  if (hash === undefined || !WEAK_HASHES.has(hash)) {
    return null;
  }
  return finding("ALG.SIGNATURE_SHA1", [objectRef(object)], {
    algorithm: algorithm.name ?? hash,
  });
}

/** One finding per public key; keys without a public half stand alone. */
function suspectedKeys(objects: readonly PkiObject[]): Finding[] {
  const groups = new Map<string, { curve: string; refs: PkiObject[] }>();
  const order: Record<PkiObject["kind"], number> = {
    certificate: 0,
    csr: 1,
    "private-key": 2,
  };
  const sorted = [...objects].sort((a, b) => order[a.kind] - order[b.kind]);
  for (const object of sorted) {
    const curve = suspectedCurve(keyFacts(object));
    if (curve === undefined) {
      continue;
    }
    const key = publicKeyOf(object)?.spkiSha256 ?? `object:${object.id}`;
    const group = groups.get(key);
    if (group === undefined) {
      groups.set(key, { curve, refs: [object] });
    } else {
      group.refs.push(object);
    }
  }
  return [...groups.values()].map((group) =>
    finding("ALG.KEY_UNDER_SUSPICION", group.refs.map(objectRef), {
      curve: group.curve,
      asOf: ALGORITHM_GUIDANCE_DATE,
    }),
  );
}

function quantumDeadline(object: PkiObject): Finding | null {
  if (
    object.kind !== "certificate" ||
    !CLASSICAL.has(object.publicKey.algorithm)
  ) {
    return null;
  }
  const end = Date.parse(object.validity.notAfter);
  const deadline =
    end >= Date.parse(NIST_DISALLOWED_FROM)
      ? 2035
      : end >= Date.parse(NIST_DEPRECATED_FROM)
        ? 2030
        : null;
  return deadline === null
    ? null
    : finding("ALG.QUANTUM_DEADLINE", [objectRef(object)], {
        deadline,
        notAfter: object.validity.notAfter,
        asOf: ALGORITHM_GUIDANCE_DATE,
      });
}

export function algorithmFindings({
  objects,
  time,
  precautionary,
}: AlgorithmRuleInput): Finding[] {
  const findings: Finding[] = [];
  const parsed = objects.filter(isParsed);
  for (const object of parsed) {
    for (const rule of [
      p256AtCa(object, time),
      rsaTooSmall(object),
      weakSignature(object),
      precautionary ? quantumDeadline(object) : null,
    ]) {
      if (rule !== null) {
        findings.push(rule);
      }
    }
  }
  if (precautionary) {
    findings.push(...suspectedKeys(parsed));
  }
  return findings;
}
