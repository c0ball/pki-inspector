// SPDX-License-Identifier: Apache-2.0
/**
 * Detection of one input (architecture 2.1): text or binary, JSON with the
 * Vault adapter, PEM, Base64 without header, DER, PKCS#7 as a container.
 * The result is a list of draft fragments in document order; the engine
 * turns them into fragments, objects and findings. Everything here is
 * synchronous and bounded by the limits of S-02-7.
 */
import { readMlDsaPrivateKey } from "../crypto/mldsa.ts";
import type {
  ContainerKind,
  Fragment,
  Location,
  UnreadableReason,
  UnrecognizedReason,
  VaultRole,
} from "../model/inputs.ts";
import type { FragmentId } from "../model/ids.ts";
import { decodeBase64, isBase64Text } from "./base64.ts";
import { DerError, type DerLimits, content } from "./der.ts";
import { formatPath, walkJson, type PathSegment } from "./json.ts";
import { keyFacts, type KeyFacts } from "./keys.ts";
import { scanPem, type PemBlock, type RepairKind } from "./pem.ts";
import { readPkcs7, type Pkcs7Extra } from "./pkcs7.ts";
import { identifyDer, type DerType, type PrivateKeyFormat } from "./sniff.ts";
import { decodeInput } from "./text.ts";
import {
  vaultDataPath,
  vaultRoleAt,
  vaultRoleOf,
  vaultTableRows,
} from "./vault.ts";

export interface DetectionLimits {
  readonly maxFragments: number;
  readonly maxJsonDepth: number;
  readonly maxNesting: number;
  readonly der: DerLimits;
}

export const defaultDetectionLimits: DetectionLimits = {
  maxFragments: 500,
  maxJsonDepth: 64,
  maxNesting: 4,
  der: { maxDepth: 32, maxNodes: 100_000 },
};

export type KeyFormat = PrivateKeyFormat | "pem-encrypted";

/** Values of the `type` parameter: what a fragment was recognised as. */
export type TypeCode =
  | "certificate"
  | "csr"
  | "crl"
  | "pkcs7"
  | "pkcs12"
  | "public-key"
  | `private-key-${KeyFormat}`
  | "unknown";

export type DraftOutcome =
  | {
      readonly kind: "object";
      readonly objectKind: "certificate" | "csr";
      readonly der: Uint8Array;
    }
  | {
      readonly kind: "key";
      readonly format: KeyFormat;
      /** Secret bytes for the key vault; null for encrypted keys. */
      readonly der: Uint8Array | null;
      readonly facts: KeyFacts | null;
      /** Algorithm named by a PEM label when the key itself is encrypted. */
      readonly labelAlgorithm?: "rsa" | "ec";
    }
  | { readonly kind: "container" }
  | {
      readonly kind: "unsupported";
      readonly type: "pkcs12" | "crl" | "public-key";
    }
  | {
      readonly kind: "unrecognized";
      readonly reason: UnrecognizedReason;
      readonly firstBytes: string;
      readonly label?: string;
    }
  | {
      readonly kind: "unreadable";
      readonly reason: UnreadableReason;
      readonly firstBytes: string;
      readonly type: TypeCode;
    }
  | {
      readonly kind: "limit";
      readonly limit: LimitName;
      readonly value: number;
    };

export type LimitName =
  "input-size" | "inventory-size" | "fragments" | "json-depth" | "nesting";

export interface DraftFragment {
  readonly location: Location;
  /** For PKCS#7 entries: index of the container draft. */
  readonly parentIndex?: number;
  readonly encoding: Fragment["encoding"];
  readonly detectedType: Fragment["detectedType"];
  readonly repairs: readonly RepairKind[];
  /** Ordered bundle this fragment belongs to, keyed within the input. */
  readonly sequence?: {
    readonly key: string;
    readonly index: number;
    readonly ordered: boolean;
  };
  readonly labelMismatch?: {
    readonly label: string;
    readonly detected: TypeCode;
  };
  readonly pkcs7Extra?: readonly Pkcs7Extra[];
  readonly outcome: DraftOutcome;
}

export interface Detection {
  readonly container: ContainerKind;
  readonly fragments: readonly DraftFragment[];
}

const labelTypes: Readonly<
  Record<string, DerType["kind"] | `key-${PrivateKeyFormat}`>
> = {
  CERTIFICATE: "certificate",
  "X509 CERTIFICATE": "certificate",
  "TRUSTED CERTIFICATE": "certificate",
  "CERTIFICATE REQUEST": "csr",
  "NEW CERTIFICATE REQUEST": "csr",
  "X509 CRL": "crl",
  PKCS7: "pkcs7",
  CMS: "pkcs7",
  PKCS12: "pkcs12",
  "PUBLIC KEY": "public-key",
  "RSA PUBLIC KEY": "public-key",
  "PRIVATE KEY": "key-pkcs8",
  "RSA PRIVATE KEY": "key-pkcs1",
  "EC PRIVATE KEY": "key-sec1",
  "ENCRYPTED PRIVATE KEY": "key-pkcs8-encrypted",
};

/** Blocks that belong to a key file and carry nothing to analyse. */
const ignoredLabels = new Set(["EC PARAMETERS", "DH PARAMETERS"]);

export function hexPrefix(bytes: Uint8Array, count = 16): string {
  return Array.from(bytes.subarray(0, count), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function typeCode(type: DerType): TypeCode {
  return type.kind === "private-key" ? `private-key-${type.format}` : type.kind;
}

function labelExpectation(label: string): TypeCode | null {
  const expected = labelTypes[label];
  if (expected === undefined) {
    return null;
  }
  return expected.startsWith("key-")
    ? (`private-key-${expected.slice(4)}` as TypeCode)
    : (expected as TypeCode);
}

interface Context {
  readonly limits: DetectionLimits;
  readonly fragments: DraftFragment[];
  full: boolean;
}

function push(context: Context, draft: DraftFragment): number {
  if (context.fragments.length >= context.limits.maxFragments) {
    if (!context.full) {
      context.full = true;
      context.fragments.push({
        location: { kind: "whole" },
        encoding: draft.encoding,
        detectedType: "unknown",
        repairs: [],
        outcome: {
          kind: "limit",
          limit: "fragments",
          value: context.limits.maxFragments,
        },
      });
    }
    return -1;
  }
  context.fragments.push(draft);
  return context.fragments.length - 1;
}

interface Placement {
  readonly location: Location;
  readonly encoding: Fragment["encoding"];
  readonly repairs?: readonly RepairKind[];
  readonly sequence?: DraftFragment["sequence"];
  readonly parentIndex?: number;
  readonly label?: string;
  /** When true, failures are reported; otherwise unknown content is skipped. */
  readonly expectPki: boolean;
}

/** Turns one DER structure into drafts (and PKCS#7 entries into more). */
function detectDer(
  context: Context,
  bytes: Uint8Array,
  placement: Placement,
  depth: number,
): void {
  const base = {
    location: placement.location,
    encoding: placement.encoding,
    repairs: placement.repairs ?? [],
    ...(placement.sequence === undefined
      ? {}
      : { sequence: placement.sequence }),
    ...(placement.parentIndex === undefined
      ? {}
      : { parentIndex: placement.parentIndex }),
  };
  const expected =
    placement.label === undefined ? null : labelExpectation(placement.label);
  let identified;
  try {
    identified = identifyDer(bytes, context.limits.der);
  } catch (error) {
    if (!(error instanceof DerError)) {
      throw error;
    }
    if (placement.expectPki) {
      push(context, {
        ...base,
        detectedType: "unknown",
        outcome: {
          kind: "unreadable",
          reason:
            error.reason === "der-truncated" ? "der-truncated" : "der-invalid",
          firstBytes: hexPrefix(bytes),
          type: expected ?? "unknown",
        },
      });
    }
    return;
  }
  const { type, root, trailing } = identified;
  const code = typeCode(type);
  const trustedCertificate =
    placement.label === "TRUSTED CERTIFICATE" && type.kind === "certificate";
  if (trailing > 0 && !trustedCertificate && placement.encoding !== "der") {
    push(context, {
      ...base,
      detectedType: "unknown",
      outcome: {
        kind: "unreadable",
        reason: "der-invalid",
        firstBytes: hexPrefix(bytes),
        type: code,
      },
    });
    return;
  }
  const labelMismatch =
    expected !== null && expected !== code && type.kind !== "unknown"
      ? { label: placement.label ?? "", detected: code }
      : undefined;
  const extra = labelMismatch === undefined ? {} : { labelMismatch };
  const der = bytes.subarray(0, root.end);

  switch (type.kind) {
    case "certificate":
    case "csr":
      push(context, {
        ...base,
        ...extra,
        detectedType: type.kind,
        outcome: { kind: "object", objectKind: type.kind, der },
      });
      return;
    case "private-key": {
      const readable = type.format !== "pkcs8-encrypted";
      const facts =
        type.format === "pkcs8-encrypted"
          ? null
          : keyFacts(der, root, type.format);
      // An ML-DSA key whose seed and expanded key disagree is not used (S-10-3).
      if (facts?.algorithm === "ml-dsa") {
        const privateKey = root.children[2];
        const key =
          privateKey === undefined
            ? null
            : readMlDsaPrivateKey(facts.oid, content(der, privateKey));
        if (key !== null && !key.ok && key.reason === "inconsistent") {
          push(context, {
            ...base,
            ...extra,
            detectedType: "private-key",
            outcome: {
              kind: "unreadable",
              reason: "key-inconsistent",
              firstBytes: hexPrefix(bytes),
              type: code,
            },
          });
          return;
        }
      }
      push(context, {
        ...base,
        ...extra,
        detectedType: "private-key",
        outcome: {
          kind: "key",
          format: type.format,
          der: readable ? der : null,
          facts,
        },
      });
      return;
    }
    case "crl":
    case "pkcs12":
    case "public-key":
      push(context, {
        ...base,
        ...extra,
        detectedType: type.kind,
        outcome: { kind: "unsupported", type: type.kind },
      });
      return;
    case "pkcs7": {
      const content = readPkcs7(der, root, type.contentType);
      if (!content.ok) {
        push(context, {
          ...base,
          detectedType: "pkcs7",
          outcome: {
            kind: "unrecognized",
            reason: "der-unknown",
            firstBytes: hexPrefix(bytes),
          },
        });
        return;
      }
      const parentIndex = push(context, {
        ...base,
        ...extra,
        detectedType: "pkcs7",
        ...(content.extra.length > 0 ? { pkcs7Extra: content.extra } : {}),
        outcome: { kind: "container" },
      });
      if (parentIndex < 0) {
        return;
      }
      if (depth + 1 > context.limits.maxNesting) {
        pushNestingLimit(context, placement.location);
        return;
      }
      content.certificates.forEach((certificate, index) => {
        detectDer(
          context,
          certificate,
          {
            location: {
              kind: "pkcs7-entry",
              parent: "" as FragmentId,
              index,
            },
            encoding: "der",
            parentIndex,
            sequence: {
              key: `pkcs7:${String(parentIndex)}`,
              index,
              ordered: false,
            },
            expectPki: true,
          },
          depth + 1,
        );
      });
      return;
    }
    case "unknown":
      if (placement.expectPki) {
        push(context, {
          ...base,
          detectedType: "unknown",
          outcome: {
            kind: "unrecognized",
            reason: "der-unknown",
            firstBytes: hexPrefix(bytes),
          },
        });
      }
      return;
  }
}

function pushNestingLimit(context: Context, location: Location): void {
  push(context, {
    location,
    encoding: "der",
    detectedType: "unknown",
    repairs: [],
    outcome: {
      kind: "limit",
      limit: "nesting",
      value: context.limits.maxNesting,
    },
  });
}

/** Hex of an ASCII string, e.g. the start of a PEM block. */
function asciiHex(text: string, count = 16): string {
  return Array.from(text.slice(0, count), (char) =>
    char.charCodeAt(0).toString(16).padStart(2, "0"),
  ).join("");
}

/** One PEM block: label rules, encrypted keys, then the DER inside. */
function detectPemBlock(
  context: Context,
  block: PemBlock,
  placement: Omit<Placement, "repairs" | "label" | "expectPki">,
  depth: number,
): void {
  if (ignoredLabels.has(block.label)) {
    return;
  }
  const base = {
    location: placement.location,
    encoding: placement.encoding,
    // Repairs matter only for blocks that are read; see detectDer below.
    repairs: [] as readonly RepairKind[],
    ...(placement.sequence === undefined
      ? {}
      : { sequence: placement.sequence }),
  };
  const rawStart = asciiHex(`-----BEGIN ${block.label}-----`);
  if (
    block.label === "OPENSSH PRIVATE KEY" ||
    block.label === "SSH2 PUBLIC KEY"
  ) {
    push(context, {
      ...base,
      detectedType: "unknown",
      outcome: {
        kind: "unrecognized",
        reason: "openssh-key",
        firstBytes: rawStart,
        label: block.label,
      },
    });
    return;
  }
  const expected = labelExpectation(block.label);
  if (expected === null && !block.result.ok) {
    push(context, {
      ...base,
      detectedType: "unknown",
      outcome: {
        kind: "unrecognized",
        reason: "pem-label-unknown",
        firstBytes: rawStart,
        label: block.label,
      },
    });
    return;
  }
  if (!block.result.ok) {
    push(context, {
      ...base,
      detectedType: "unknown",
      outcome: {
        kind: "unreadable",
        reason: block.result.reason,
        firstBytes: rawStart,
        type: expected ?? "unknown",
      },
    });
    return;
  }
  if (block.headers["Proc-Type"]?.includes("ENCRYPTED") === true) {
    push(context, {
      ...base,
      detectedType: "private-key",
      outcome: {
        kind: "key",
        format: "pem-encrypted",
        der: null,
        facts: null,
        ...(block.label.startsWith("RSA")
          ? { labelAlgorithm: "rsa" as const }
          : block.label.startsWith("EC")
            ? { labelAlgorithm: "ec" as const }
            : {}),
      },
    });
    return;
  }
  if (expected === null) {
    // Unknown label: read by content if it is PKI, otherwise report the label.
    const before = context.fragments.length;
    detectDer(
      context,
      block.result.bytes,
      {
        ...placement,
        repairs: block.repairs,
        label: block.label,
        expectPki: false,
      },
      depth,
    );
    if (context.fragments.length === before) {
      push(context, {
        ...base,
        detectedType: "unknown",
        outcome: {
          kind: "unrecognized",
          reason: "pem-label-unknown",
          firstBytes: rawStart,
          label: block.label,
        },
      });
    }
    return;
  }
  detectDer(
    context,
    block.result.bytes,
    {
      ...placement,
      repairs: block.repairs,
      label: block.label,
      expectPki: true,
    },
    depth,
  );
}

function blockLocation(
  block: PemBlock,
  vaultRole: VaultRole | undefined,
): Location {
  return {
    kind: "pem-block",
    index: block.index,
    lineStart: block.lineStart,
    lineEnd: block.lineEnd,
    label: block.label,
    ...(vaultRole === undefined ? {} : { vaultRole }),
  };
}

function detectPemText(context: Context, text: string, depth: number): boolean {
  const scan = scanPem(text, context.limits.maxFragments);
  if (scan.blocks.length === 0) {
    return false;
  }
  const rows = vaultTableRows(text);
  scan.blocks.forEach((block) => {
    const role = rows === null ? undefined : vaultRoleAt(rows, block.start);
    const rowKey =
      rows === null
        ? "pem"
        : `row:${rows.find((row) => row.start <= block.start && block.start < row.end)?.field ?? "?"}`;
    const sameSequence = scan.blocks.filter((other) => {
      if (rows === null) {
        return true;
      }
      const row = rows.find(
        (entry) => entry.start <= other.start && other.start < entry.end,
      );
      return `row:${row?.field ?? "?"}` === rowKey;
    });
    detectPemBlock(
      context,
      block,
      {
        location: blockLocation(block, role),
        encoding: "pem",
        sequence: {
          key: rowKey,
          index: sameSequence.indexOf(block),
          ordered: true,
        },
      },
      depth,
    );
  });
  if (scan.truncated && !context.full) {
    context.full = true;
    context.fragments.push({
      location: { kind: "whole" },
      encoding: "pem",
      detectedType: "unknown",
      repairs: [],
      outcome: {
        kind: "limit",
        limit: "fragments",
        value: context.limits.maxFragments,
      },
    });
  }
  return true;
}

/** `Certificate: MII…` lines as printed by `ipa cert-show` (S-03-20). */
const ipaLine =
  /^[ \t]*(Certificate|Certificate chain):[ \t]*([A-Za-z0-9+/]{32,}={0,2})[ \t]*$/;

function detectIpaText(context: Context, text: string): boolean {
  const found: { line: number; label: string; der: Uint8Array }[] = [];
  text.split(/\r?\n/u).forEach((line, index) => {
    const match = ipaLine.exec(line);
    const der = match === null ? null : base64Der(match[2] ?? "");
    if (match !== null && der !== null && isKnownDer(der, context.limits.der)) {
      found.push({ line: index + 1, label: match[1] ?? "Certificate", der });
    }
  });
  found.forEach((entry, index) => {
    if (!context.full) {
      detectDer(
        context,
        entry.der,
        {
          location: { kind: "text-line", line: entry.line, label: entry.label },
          encoding: "base64",
          ...(found.length > 1
            ? { sequence: { key: "ipa", index, ordered: true } }
            : {}),
          expectPki: true,
        },
        0,
      );
    }
  });
  return found.length > 0;
}

/** Base64 without header that decodes to a known DER type. */
function base64Der(text: string): Uint8Array | null {
  const clean = text.replace(/\s+/gu, "");
  if (clean.length < 32 || !isBase64Text(clean)) {
    return null;
  }
  const decoded = decodeBase64(clean);
  return decoded.ok ? decoded.bytes : null;
}

function isKnownDer(bytes: Uint8Array, limits: DerLimits): boolean {
  try {
    return identifyDer(bytes, limits).type.kind !== "unknown";
  } catch {
    return false;
  }
}

function detectJsonString(
  context: Context,
  value: string,
  segments: readonly PathSegment[],
  role: VaultRole | undefined,
  depth: number,
): void {
  const path = formatPath(segments);
  const parent = segments.slice(0, -1);
  const last = segments[segments.length - 1];
  const arraySequence =
    typeof last === "number"
      ? { key: `json:${formatPath(parent)}`, index: last, ordered: true }
      : undefined;
  if (depth + 1 > context.limits.maxNesting) {
    pushNestingLimit(context, { kind: "json", path });
    return;
  }

  const pemIn = (text: string, encoding: Fragment["encoding"]): boolean => {
    const scan = scanPem(text, context.limits.maxFragments);
    const blocks = scan.blocks.filter(
      (block) => !ignoredLabels.has(block.label),
    );
    if (blocks.length === 0) {
      return false;
    }
    blocks.forEach((block, index) => {
      const single = blocks.length === 1;
      detectPemBlock(
        context,
        block,
        {
          location: single
            ? {
                kind: "json",
                path,
                ...(role === undefined ? {} : { vaultRole: role }),
              }
            : {
                kind: "json-pem-block",
                path,
                index,
                label: block.label,
                ...(role === undefined ? {} : { vaultRole: role }),
              },
          encoding,
          ...(single
            ? arraySequence === undefined
              ? {}
              : { sequence: arraySequence }
            : { sequence: { key: `json:${path}`, index, ordered: true } }),
        },
        depth + 1,
      );
    });
    return true;
  };

  if (value.includes("-----BEGIN ") && pemIn(value, "pem")) {
    return;
  }
  const decoded = base64Der(value);
  if (decoded === null) {
    return;
  }
  const inner = decodeInput(decoded);
  if (inner.kind === "text" && inner.text.includes("-----BEGIN ")) {
    // Base64 of PEM, e.g. tls.crt in a Kubernetes secret.
    if (depth + 2 > context.limits.maxNesting) {
      pushNestingLimit(context, { kind: "json", path });
      return;
    }
    pemIn(inner.text, "base64");
    return;
  }
  if (role === undefined && !isKnownDer(decoded, context.limits.der)) {
    return; // some other Base64 value, e.g. a token
  }
  detectDer(
    context,
    decoded,
    {
      location: {
        kind: "json",
        path,
        ...(role === undefined ? {} : { vaultRole: role }),
      },
      encoding: "base64",
      ...(arraySequence === undefined ? {} : { sequence: arraySequence }),
      expectPki: role !== undefined,
    },
    depth + 1,
  );
}

function wholeUnrecognized(
  context: Context,
  reason: UnrecognizedReason,
  bytes: Uint8Array,
  encoding: Fragment["encoding"],
): void {
  push(context, {
    location: { kind: "whole" },
    encoding,
    detectedType: "unknown",
    repairs: [],
    outcome: { kind: "unrecognized", reason, firstBytes: hexPrefix(bytes) },
  });
}

const sshKeyLine =
  /^(ssh-(rsa|dss|ed25519)|ecdsa-sha2-\S+|sk-\S+@openssh\.com) [A-Za-z0-9+/=]+/mu;

export function detectInput(
  bytes: Uint8Array,
  limits: DetectionLimits = defaultDetectionLimits,
): Detection {
  const context: Context = { limits, fragments: [], full: false };
  const decoded = decodeInput(bytes);

  if (decoded.kind === "binary") {
    // DER always starts with a SEQUENCE; anything else is not DER at all.
    if (bytes[0] !== 0x30) {
      wholeUnrecognized(context, "binary-unknown", bytes, "der");
      return { container: "unknown", fragments: context.fragments };
    }
    // Concatenated DER structures form one sequence (some .der chain files).
    let offset = 0;
    let index = 0;
    let container: ContainerKind = "der";
    while (offset < bytes.length && !context.full) {
      const rest = bytes.subarray(offset);
      if (rest[0] !== 0x30) {
        push(context, {
          location: { kind: "whole" },
          encoding: "der",
          detectedType: "unknown",
          repairs: [],
          sequence: { key: "der", index, ordered: true },
          outcome: {
            kind: "unrecognized",
            reason: "binary-unknown",
            firstBytes: hexPrefix(rest),
          },
        });
        break;
      }
      let end: number;
      try {
        end = identifyDer(rest, limits.der).root.end;
      } catch {
        end = rest.length;
      }
      if (index === 0) {
        try {
          const first = identifyDer(rest, limits.der).type;
          if (first.kind === "pkcs7") {
            container = "pkcs7";
          } else if (first.kind === "unknown" && end === rest.length) {
            container = "unknown";
          }
        } catch {
          container = "unknown";
        }
      }
      const before = context.fragments.length;
      detectDer(
        context,
        rest.subarray(0, end),
        {
          location: { kind: "whole" },
          encoding: "der",
          ...(end < rest.length || index > 0
            ? { sequence: { key: "der", index, ordered: true } }
            : {}),
          expectPki: true,
        },
        0,
      );
      if (context.fragments.length === before) {
        break;
      }
      offset += end;
      index += 1;
    }
    if (context.fragments.length === 0) {
      wholeUnrecognized(context, "binary-unknown", bytes, "der");
      container = "unknown";
    }
    return { container, fragments: context.fragments };
  }

  const text = decoded.text;
  const json = walkJson(text, limits.maxJsonDepth);
  if (json.ok) {
    const dataPath = vaultDataPath(json.root);
    for (const entry of json.strings) {
      if (context.full) {
        break;
      }
      const role =
        dataPath === null ? undefined : vaultRoleOf(dataPath, entry.segments);
      detectJsonString(context, entry.value, entry.segments, role, 0);
    }
    if (json.tooDeep) {
      push(context, {
        location: { kind: "whole" },
        encoding: "pem",
        detectedType: "unknown",
        repairs: [],
        outcome: {
          kind: "limit",
          limit: "json-depth",
          value: limits.maxJsonDepth,
        },
      });
    }
    if (context.fragments.length === 0) {
      wholeUnrecognized(context, "json-without-pki", bytes, "pem");
    }
    return {
      container: dataPath === null ? "json" : "vault-json",
      fragments: context.fragments,
    };
  }

  if (detectPemText(context, text, 0)) {
    return {
      container: vaultTableRows(text) === null ? "pem" : "vault-table",
      fragments: context.fragments,
    };
  }

  if (detectIpaText(context, text)) {
    return { container: "ipa", fragments: context.fragments };
  }

  const base64 = base64Der(text);
  if (base64 !== null && isKnownDer(base64, limits.der)) {
    detectDer(
      context,
      base64,
      { location: { kind: "whole" }, encoding: "base64", expectPki: true },
      0,
    );
    return { container: "base64", fragments: context.fragments };
  }

  wholeUnrecognized(
    context,
    sshKeyLine.test(text) ? "openssh-key" : "text-without-pki",
    bytes,
    "pem",
  );
  return { container: "unknown", fragments: context.fragments };
}
