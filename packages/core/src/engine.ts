// SPDX-License-Identifier: Apache-2.0
import { analyseGraph, type SignatureCache } from "./analysis/graph.ts";
import { analysisFindings } from "./analysis/rules.ts";
import { algorithmFindings } from "./analysis/algorithms.ts";
import { buildComparisons, comparisonFindings } from "./analysis/comparison.ts";
import { validityAt } from "./analysis/validity.ts";
import type { CryptoBackend, KeyHandle } from "./crypto/types.ts";
import {
  defaultDetectionLimits,
  detectInput,
  type DetectionLimits,
  type DraftFragment,
  type LimitName,
  hexPrefix,
} from "./detect/detect.ts";
import {
  findingDefinition,
  type Finding,
  type FindingCode,
} from "./findings/catalog.ts";
import type { FindingRef } from "./findings/types.ts";
import type { FragmentId, InputId, ObjectId, SequenceId } from "./model/ids.ts";
import type {
  ContainerKind,
  Fragment,
  FragmentResult,
  InputInfo,
  Location,
  NewInput,
} from "./model/inputs.ts";
import type {
  CertificateObject,
  CsrObject,
  InventoryObject,
  PrivateKeyObject,
  PublicKeyInfo,
} from "./model/objects.ts";
import {
  type ParseResult,
  parseCertificate,
  parseCsr,
} from "./parse/certificate.ts";
import { prepareKey } from "./parse/privateKey.ts";
import { extractCsr, type CsrExtraction } from "./csr/extract.ts";
import { emptySnapshot, type Snapshot } from "./model/snapshot.ts";

export interface EngineLimits {
  /** Bytes per input (S-02-7: 5 MB). */
  readonly maxInputBytes: number;
  /** Bytes of all inputs together (S-02-7: 20 MB). */
  readonly maxInventoryBytes: number;
  readonly detection: DetectionLimits;
}

export const defaultEngineLimits: EngineLimits = {
  maxInputBytes: 5 * 1024 * 1024,
  maxInventoryBytes: 20 * 1024 * 1024,
  detection: defaultDetectionLimits,
};

export interface EngineOptions {
  readonly crypto: CryptoBackend;
  /** Clock used when no explicit validation time is set. */
  readonly now?: () => Date;
  readonly limits?: EngineLimits;
}

/**
 * The inventory and its analysis. Every change recomputes the complete
 * snapshot; with the inventory sizes the app targets this is cheaper and
 * safer than incremental updates. Private key bytes stay inside the engine
 * (the key vault of the worker) and never enter a snapshot.
 */
export interface Engine {
  addInputs(inputs: readonly NewInput[]): Promise<Snapshot>;
  removeInput(id: InputId): Promise<Snapshot>;
  clear(): Snapshot;
  /** `null` returns to "now". */
  setValidationTime(time: string | null): Promise<Snapshot>;
  /** Turns the precautionary algorithm checks on or off (S-09-3). */
  setPrecautionary(on: boolean): Promise<Snapshot>;
  /**
   * Compares a CSR with a certificate by hand (S-06-2 c); `null` removes the
   * pairing. It lasts until one of the two objects leaves the inventory.
   */
  setPairing(csr: ObjectId, certificate: ObjectId | null): Promise<Snapshot>;
  /**
   * A CSR with the properties of a certificate, signed with the matching
   * private key, or the OpenSSL configuration for it (V-07-3). The key never
   * leaves the engine.
   */
  extractCsr(certificate: ObjectId): Promise<CsrExtraction>;
  snapshot(): Snapshot;
  /** Number of readable private keys held for matching (never their bytes). */
  keyVaultSize(): number;
}

/** A draft with the identity the engine computed for it. */
interface Analyzed {
  readonly draft: DraftFragment;
  readonly objectId: ObjectId | null;
  readonly publicKey: PublicKeyInfo | null;
  /** Keys: public key computed from the private key (S-03-3). */
  readonly derived?: boolean;
  /** Keys: the imported CryptoKey, `null` if the import failed, absent if not tried. */
  readonly vaultKey?: KeyHandle | null;
  /** Parser result for certificates and CSRs. */
  readonly parsed?: ParseResult<CertificateObject> | ParseResult<CsrObject>;
}

interface StoredInput {
  readonly id: InputId;
  readonly name: string;
  readonly kind: NewInput["kind"];
  readonly byteLength: number;
  readonly container: ContainerKind;
  readonly analyzed: readonly Analyzed[];
  /** A limit that stopped the input before detection. */
  readonly rejected?: { readonly limit: LimitName; readonly value: number };
}

/** The value, or an error for states the engine never produces. */
function required<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) {
    throw new Error(`Internal error: missing ${what}`);
  }
  return value;
}

function hex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

/** Copies into a plain ArrayBuffer-backed array, as WebCrypto expects. */
function own(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  return new Uint8Array(bytes);
}

export function createEngine(options: EngineOptions): Engine {
  const now = options.now ?? (() => new Date());
  const limits = options.limits ?? defaultEngineLimits;
  const subtle = options.crypto.subtle;
  const inputs = new Map<InputId, StoredInput>();
  let validationTime: string | null = null;
  let precautionary = false;
  const pairings = new Map<ObjectId, ObjectId>();
  let nextInputNumber = 1;
  let current = emptySnapshot(now());

  async function sha(
    algorithm: "SHA-1" | "SHA-256",
    bytes: Uint8Array,
  ): Promise<string> {
    return hex(await subtle.digest(algorithm, own(bytes)));
  }

  async function analyze(
    id: InputId,
    drafts: readonly DraftFragment[],
  ): Promise<Analyzed[]> {
    let unnamedKeys = 0;
    const result: Analyzed[] = [];
    for (const draft of drafts) {
      const outcome = draft.outcome;
      if (outcome.kind === "object") {
        result.push({
          draft,
          objectId: `sha256:${await sha("SHA-256", outcome.der)}` as ObjectId,
          publicKey: null,
          parsed:
            outcome.objectKind === "certificate"
              ? await parseCertificate(outcome.der, sha)
              : await parseCsr(outcome.der, sha),
        });
      } else if (outcome.kind === "key") {
        const prepared =
          outcome.der !== null &&
          outcome.facts !== null &&
          outcome.format !== "pkcs8-encrypted" &&
          outcome.format !== "pem-encrypted"
            ? prepareKey(outcome.der, outcome.format, outcome.facts)
            : null;
        const facts = prepared?.facts ?? outcome.facts;
        let vaultKey: KeyHandle | null | undefined = prepared?.mlDsa;
        if (prepared?.pkcs8 != null && prepared.algorithm !== null) {
          try {
            vaultKey = await subtle.importKey(
              "pkcs8",
              own(prepared.pkcs8),
              prepared.algorithm,
              false,
              ["sign"],
            );
          } catch {
            vaultKey = null;
          }
        }
        let publicKey: PublicKeyInfo | null = null;
        let objectId: ObjectId;
        if (facts?.spki != null && facts.publicKeyBits !== null) {
          const spkiSha256 = await sha("SHA-256", facts.spki);
          publicKey = {
            algorithm: facts.algorithm,
            oid: facts.oid,
            ...(facts.rsa === undefined ? {} : { rsa: facts.rsa }),
            ...(facts.params.curve === undefined
              ? {}
              : { ec: { curve: facts.params.curve } }),
            spkiSha256,
            keyIdSha1: await sha("SHA-1", facts.publicKeyBits),
          };
          objectId = `key:${spkiSha256}` as ObjectId;
        } else {
          unnamedKeys += 1;
          objectId = `key:${id}-${String(unnamedKeys)}` as ObjectId;
        }
        result.push({
          draft,
          objectId,
          publicKey,
          derived: prepared?.derived ?? false,
          ...(vaultKey === undefined ? {} : { vaultKey }),
        });
      } else {
        result.push({ draft, objectId: null, publicKey: null });
      }
    }
    return result;
  }

  function storedBytes(): number {
    let total = 0;
    for (const input of inputs.values()) {
      if (input.rejected === undefined) {
        total += input.byteLength;
      }
    }
    return total;
  }

  /** Signature results survive recomputations (S-04-2). */
  const signatureCache: SignatureCache = new Map();
  const digestText = (text: string): Promise<string> =>
    sha(
      "SHA-256",
      new (
        globalThis as unknown as {
          TextEncoder: new () => { encode(input: string): Uint8Array };
        }
      ).TextEncoder().encode(text),
    );

  async function recompute(): Promise<Snapshot> {
    const time = new Date(validationTime ?? now().toISOString()).toISOString();
    const base = buildSnapshot([...inputs.values()], time);
    const analysis = await analyseGraph(
      base.objects,
      options.crypto,
      signatureCache,
      time,
      digestText,
    );
    // A pairing ends when one of its objects leaves the inventory.
    const present = new Set(base.objects.map((object) => object.id));
    for (const [csr, certificate] of pairings) {
      if (!present.has(csr) || !present.has(certificate)) {
        pairings.delete(csr);
      }
    }
    const comparisons = buildComparisons(
      base.objects,
      analysis.graph,
      pairings,
    );
    current = {
      ...base,
      graph: analysis.graph,
      comparisons,
      findings: [
        ...base.findings,
        ...analysisFindings({
          analysis,
          objects: base.objects,
          inputs: base.inputs,
          fragments: base.fragments,
        }),
        ...comparisonFindings(base.objects, comparisons),
        ...algorithmFindings({ objects: base.objects, time, precautionary }),
      ],
      validationTime: time,
      precautionary,
      revision: current.revision + 1,
    };
    return current;
  }

  return {
    async addInputs(newInputs) {
      for (const input of newInputs) {
        const id = `input-${String(nextInputNumber)}` as InputId;
        nextInputNumber += 1;
        const base = {
          id,
          name: input.name,
          kind: input.kind,
          byteLength: input.bytes.byteLength,
        };
        if (input.bytes.byteLength > limits.maxInputBytes) {
          inputs.set(id, {
            ...base,
            container: "unknown",
            analyzed: [],
            rejected: { limit: "input-size", value: limits.maxInputBytes },
          });
          continue;
        }
        if (storedBytes() + input.bytes.byteLength > limits.maxInventoryBytes) {
          inputs.set(id, {
            ...base,
            container: "unknown",
            analyzed: [],
            rejected: {
              limit: "inventory-size",
              value: limits.maxInventoryBytes,
            },
          });
          continue;
        }
        const detection = detectInput(input.bytes, limits.detection);
        inputs.set(id, {
          ...base,
          container: detection.container,
          analyzed: await analyze(id, detection.fragments),
        });
      }
      return recompute();
    },

    removeInput(id) {
      inputs.delete(id);
      return recompute();
    },

    clear() {
      inputs.clear();
      signatureCache.clear();
      pairings.clear();
      // An empty inventory has no graph; no signature to wait for.
      const time = new Date(
        validationTime ?? now().toISOString(),
      ).toISOString();
      current = {
        ...buildSnapshot([], time),
        validationTime: time,
        precautionary,
        revision: current.revision + 1,
      };
      return current;
    },

    setValidationTime(time) {
      if (time !== null && Number.isNaN(Date.parse(time))) {
        return Promise.reject(
          new RangeError(`Invalid validation time: ${time}`),
        );
      }
      validationTime = time === null ? null : new Date(time).toISOString();
      return recompute();
    },

    setPrecautionary(on) {
      precautionary = on;
      return recompute();
    },

    setPairing(csr, certificate) {
      if (certificate === null) {
        pairings.delete(csr);
      } else {
        pairings.set(csr, certificate);
      }
      return recompute();
    },

    extractCsr(certificate) {
      const handleOf = (key: ObjectId): KeyHandle | null => {
        for (const input of inputs.values()) {
          for (const entry of input.analyzed) {
            if (entry.objectId === key && entry.vaultKey != null) {
              return entry.vaultKey;
            }
          }
        }
        return null;
      };
      return extractCsr(current, certificate, handleOf, options.crypto);
    },

    snapshot() {
      return current;
    },

    keyVaultSize() {
      const keys = new Set<ObjectId>();
      for (const input of inputs.values()) {
        for (const entry of input.analyzed) {
          if (
            entry.draft.outcome.kind === "key" &&
            entry.draft.outcome.der !== null &&
            entry.objectId !== null
          ) {
            keys.add(entry.objectId);
          }
        }
      }
      return keys.size;
    },
  };
}

/* ---------------------------------------------------------------- snapshot */

function finding(
  code: FindingCode,
  refs: readonly FindingRef[],
  params: Readonly<Record<string, string | number>>,
): Finding {
  return { code, severity: findingDefinition(code).severity, refs, params };
}

function fragmentResult(
  entry: Analyzed,
  childIds: readonly FragmentId[],
): FragmentResult {
  const outcome = entry.draft.outcome;
  switch (outcome.kind) {
    case "object":
    case "key":
      return { ok: true, objectId: required(entry.objectId, "object id") };
    case "container":
      return { ok: true, children: childIds };
    case "unsupported":
      return { ok: false, reason: "not-yet-supported", detail: outcome.type };
    case "unrecognized":
      return {
        ok: false,
        reason: outcome.reason,
        ...(outcome.label === undefined ? {} : { detail: outcome.label }),
      };
    case "unreadable":
      return { ok: false, reason: outcome.reason };
    case "limit":
      return { ok: false, reason: "limit-exceeded", detail: outcome.limit };
  }
}

/** Findings that belong to an object rather than to where it was found. */
function objectFindings(object: InventoryObject, time: string): Finding[] {
  const ref: FindingRef = { kind: "object", id: object.id };
  const out: Finding[] = object.parseIssues.flatMap((issue) =>
    issue.kind === "extension-unreadable"
      ? [
          finding("INPUT.EXTENSION_UNREADABLE", [ref], {
            oid: issue.oid,
            reason: issue.reason,
          }),
        ]
      : [],
  );
  if (object.kind === "certificate" && "validity" in object) {
    const { notBefore, notAfter } = object.validity;
    const validity = validityAt(notBefore, notAfter, time);
    switch (validity.state) {
      case "expired":
        out.push(
          finding("VALIDITY.EXPIRED", [ref], { notAfter, days: validity.days }),
        );
        break;
      case "not-yet-valid":
        out.push(
          finding("VALIDITY.NOT_YET_VALID", [ref], {
            notBefore,
            days: validity.days,
          }),
        );
        break;
      case "expiring":
        out.push(
          finding("VALIDITY.EXPIRES_SOON", [ref], {
            notAfter,
            days: validity.days,
            threshold: validity.threshold,
          }),
        );
        break;
      case "valid":
        break;
    }
  }
  return out;
}

function buildSnapshot(
  stored: readonly StoredInput[],
  time: string,
): Omit<Snapshot, "revision" | "validationTime" | "precautionary"> {
  const inputs: InputInfo[] = [];
  const fragments: Fragment[] = [];
  const objects = new Map<ObjectId, InventoryObject>();
  const occurrences = new Map<ObjectId, FragmentId[]>();
  const findings: Finding[] = [];

  for (const input of stored) {
    const inputRef: FindingRef = { kind: "input", id: input.id };
    const ids = input.analyzed.map(
      (_, index) => `${input.id}:f${String(index)}` as FragmentId,
    );
    if (input.rejected !== undefined) {
      findings.push(
        finding("INPUT.LIMIT_EXCEEDED", [inputRef], {
          limit: input.rejected.limit,
          value: input.rejected.value,
        }),
      );
    }

    const inputFindings: Finding[] = [];
    const firstInSequence = new Map<string, FragmentId>();
    const readableKeys = new Set<ObjectId>();
    const encryptedKeys = new Set<ObjectId>();

    input.analyzed.forEach((entry, index) => {
      const draft = entry.draft;
      const id = required(ids[index], "fragment id");
      const ref: FindingRef = { kind: "fragment", id };
      const childIds = ids.filter(
        (_, childIndex) =>
          input.analyzed[childIndex]?.draft.parentIndex === index,
      );
      const location: Location =
        draft.location.kind === "pkcs7-entry" && draft.parentIndex !== undefined
          ? {
              ...draft.location,
              parent: required(ids[draft.parentIndex], "parent fragment"),
            }
          : draft.location;
      fragments.push({
        id,
        inputId: input.id,
        location,
        encoding: draft.encoding,
        detectedType: draft.detectedType,
        repairs: draft.repairs.map((kind) => ({ kind })),
        ...(draft.sequence === undefined
          ? {}
          : {
              sequence: {
                id: `${input.id}:${draft.sequence.key}` as SequenceId,
                index: draft.sequence.index,
              },
            }),
        result: fragmentResult(entry, childIds),
      });

      if (draft.repairs.length > 0) {
        inputFindings.push(
          finding("INPUT.REPAIRED", [ref], {
            repairs: draft.repairs.join(","),
          }),
        );
      }
      if (draft.labelMismatch !== undefined) {
        inputFindings.push(
          finding("INPUT.LABEL_MISMATCH", [ref], {
            label: draft.labelMismatch.label,
            detected: draft.labelMismatch.detected,
          }),
        );
      }
      if (draft.pkcs7Extra !== undefined) {
        inputFindings.push(
          finding("INPUT.PKCS7_EXTRA_CONTENT", [ref], {
            content: draft.pkcs7Extra.join(","),
          }),
        );
      }

      const outcome = draft.outcome;
      switch (outcome.kind) {
        case "unrecognized":
          inputFindings.push(
            finding("INPUT.UNRECOGNIZED", [ref], {
              reason: outcome.reason,
              firstBytes: outcome.firstBytes,
              ...(outcome.label === undefined ? {} : { label: outcome.label }),
            }),
          );
          break;
        case "unreadable":
          inputFindings.push(
            finding("INPUT.UNREADABLE", [ref], {
              reason: outcome.reason,
              firstBytes: outcome.firstBytes,
              type: outcome.type,
            }),
          );
          break;
        case "unsupported":
          inputFindings.push(
            finding("INPUT.NOT_YET_SUPPORTED", [ref], { type: outcome.type }),
          );
          break;
        case "limit":
          inputFindings.push(
            finding("INPUT.LIMIT_EXCEEDED", [inputRef], {
              limit: outcome.limit,
              value: outcome.value,
            }),
          );
          break;
        case "object":
        case "key":
        case "container":
          break;
      }

      const objectId = entry.objectId;
      if (objectId === null) {
        return;
      }
      const seen = occurrences.get(objectId);
      if (seen === undefined) {
        occurrences.set(objectId, [id]);
      } else {
        seen.push(id);
      }
      if (outcome.kind === "object") {
        if (!objects.has(objectId)) {
          const parsed = required(entry.parsed, "parse result");
          if (parsed.ok) {
            objects.set(objectId, {
              ...parsed.object,
              id: objectId,
              occurrences: [],
            });
          } else {
            objects.set(objectId, {
              id: objectId,
              kind: outcome.objectKind,
              der: outcome.der.slice(),
              occurrences: [],
              parseIssues: [],
              parseError: { reason: parsed.reason, detail: parsed.detail },
            });
            inputFindings.push(
              finding("INPUT.UNREADABLE", [ref], {
                reason: parsed.reason,
                firstBytes: hexPrefix(outcome.der),
                type: outcome.objectKind,
              }),
            );
          }
        }
        if (
          outcome.objectKind === "certificate" &&
          draft.sequence !== undefined
        ) {
          const key = `${draft.sequence.key}|${objectId}`;
          const first = firstInSequence.get(key);
          if (first === undefined) {
            firstInSequence.set(key, id);
          } else {
            inputFindings.push(
              finding(
                "CHAIN.DUPLICATE",
                [ref, { kind: "fragment", id: first }],
                { first },
              ),
            );
          }
        }
      }
      if (outcome.kind === "key") {
        if (outcome.der === null) {
          encryptedKeys.add(objectId);
        } else {
          readableKeys.add(objectId);
        }
        if (!objects.has(objectId)) {
          const facts = outcome.facts;
          const key: PrivateKeyObject = {
            id: objectId,
            kind: "private-key",
            // Never the key bytes: they stay in the engine (key vault).
            der: new Uint8Array(0),
            occurrences: [],
            parseIssues: [],
            format: outcome.format,
            algorithm: facts?.algorithm ?? outcome.labelAlgorithm ?? "unknown",
            params: facts?.params ?? {},
            publicKey: entry.publicKey,
            publicKeySource:
              outcome.der === null
                ? "unavailable"
                : entry.publicKey === null
                  ? "probe-only"
                  : entry.derived === true
                    ? "derived"
                    : "embedded",
            importable:
              entry.vaultKey === undefined ? null : entry.vaultKey !== null,
          };
          objects.set(objectId, key);
        }
      }
    });

    if (readableKeys.size > 0) {
      findings.push(
        finding("INPUT.PRIVATE_KEY", [inputRef], { count: readableKeys.size }),
      );
    }
    if (encryptedKeys.size > 0) {
      findings.push(
        finding("INPUT.ENCRYPTED_KEY", [inputRef], {
          count: encryptedKeys.size,
        }),
      );
    }
    findings.push(...inputFindings);

    inputs.push({
      id: input.id,
      name: input.name,
      kind: input.kind,
      byteLength: input.byteLength,
      container: input.container,
      fragments: ids,
    });
  }

  for (const object of objects.values()) {
    findings.push(...objectFindings(object, time));
  }

  return {
    inputs,
    fragments,
    objects: [...objects.values()].map((object) => ({
      ...object,
      occurrences: occurrences.get(object.id) ?? [],
    })),
    graph: { nodes: [], edges: [], paths: [] },
    comparisons: [],
    findings,
  };
}
