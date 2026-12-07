// SPDX-License-Identifier: Apache-2.0
/**
 * A small, strict reader for ASN.1 DER (decision S-02-6). It only builds the
 * tree of tag-length-value nodes with byte positions; it never interprets
 * content beyond that. Input is untrusted: every length is checked against
 * the buffer, depth and node count are bounded, and nothing is copied.
 *
 * BER indefinite lengths are accepted for constructed nodes only, because
 * some tools export PKCS#7 that way; the node records it.
 */

export type TagClass = "universal" | "application" | "context" | "private";

export interface DerNode {
  readonly tagClass: TagClass;
  readonly constructed: boolean;
  /** Tag number within its class, e.g. 16 for SEQUENCE, 0 for [0]. */
  readonly tagNumber: number;
  /** Offset of the first tag byte. */
  readonly start: number;
  /** Offset of the first content byte. */
  readonly contentStart: number;
  /** Offset after the last content byte (before end-of-contents for BER). */
  readonly contentEnd: number;
  /** Offset after the whole node, including a BER end-of-contents marker. */
  readonly end: number;
  readonly indefinite: boolean;
  /** Children of constructed nodes; empty for primitive ones. */
  readonly children: readonly DerNode[];
}

export type DerErrorReason = "der-truncated" | "der-invalid" | "der-too-deep";

export class DerError extends Error {
  readonly reason: DerErrorReason;
  readonly offset: number;

  constructor(reason: DerErrorReason, offset: number, message: string) {
    super(message);
    this.name = "DerError";
    this.reason = reason;
    this.offset = offset;
  }
}

export interface DerLimits {
  /** Maximum nesting depth (S-02-7: 32). */
  readonly maxDepth: number;
  /** Maximum number of nodes in one tree. */
  readonly maxNodes: number;
}

export const defaultDerLimits: DerLimits = { maxDepth: 32, maxNodes: 100_000 };

/** Universal tag numbers used by the detection layer. */
export const UNIVERSAL = {
  BOOLEAN: 1,
  INTEGER: 2,
  BIT_STRING: 3,
  OCTET_STRING: 4,
  NULL: 5,
  OBJECT_IDENTIFIER: 6,
  UTF8_STRING: 12,
  SEQUENCE: 16,
  SET: 17,
  PRINTABLE_STRING: 19,
  IA5_STRING: 22,
  UTC_TIME: 23,
  GENERALIZED_TIME: 24,
} as const;

const tagClasses: readonly TagClass[] = [
  "universal",
  "application",
  "context",
  "private",
];

interface Header {
  readonly tagClass: TagClass;
  readonly constructed: boolean;
  readonly tagNumber: number;
  readonly contentStart: number;
  /** null for indefinite length. */
  readonly length: number | null;
}

function readHeader(bytes: Uint8Array, offset: number, limit: number): Header {
  const first = bytes[offset];
  if (first === undefined || offset >= limit) {
    throw new DerError("der-truncated", offset, "Missing tag");
  }
  const tagClass = tagClasses[first >> 6] ?? "universal";
  const constructed = (first & 0x20) !== 0;
  let tagNumber = first & 0x1f;
  let position = offset + 1;
  if (tagNumber === 0x1f) {
    // High tag number form: base-128 digits, at most 4 bytes here.
    tagNumber = 0;
    for (let count = 0; ; count += 1) {
      const byte = bytes[position];
      if (byte === undefined || position >= limit) {
        throw new DerError("der-truncated", position, "Truncated tag");
      }
      if (count === 4) {
        throw new DerError("der-invalid", offset, "Tag number too large");
      }
      tagNumber = tagNumber * 128 + (byte & 0x7f);
      position += 1;
      if ((byte & 0x80) === 0) {
        break;
      }
    }
  }
  const lengthByte = bytes[position];
  if (lengthByte === undefined || position >= limit) {
    throw new DerError("der-truncated", position, "Missing length");
  }
  position += 1;
  if (lengthByte < 0x80) {
    return {
      tagClass,
      constructed,
      tagNumber,
      contentStart: position,
      length: lengthByte,
    };
  }
  if (lengthByte === 0x80) {
    if (!constructed) {
      throw new DerError(
        "der-invalid",
        offset,
        "Indefinite length on a primitive node",
      );
    }
    return {
      tagClass,
      constructed,
      tagNumber,
      contentStart: position,
      length: null,
    };
  }
  const count = lengthByte & 0x7f;
  if (count > 4) {
    throw new DerError("der-invalid", offset, "Length field too long");
  }
  let length = 0;
  for (let index = 0; index < count; index += 1) {
    const byte = bytes[position + index];
    if (byte === undefined || position + index >= limit) {
      throw new DerError("der-truncated", position, "Truncated length");
    }
    length = length * 256 + byte;
  }
  return {
    tagClass,
    constructed,
    tagNumber,
    contentStart: position + count,
    length,
  };
}

/**
 * Reads one node starting at `offset`. Throws DerError for truncated or
 * malformed input and when a limit is reached.
 */
export function readNode(
  bytes: Uint8Array,
  offset = 0,
  limits: DerLimits = defaultDerLimits,
  end = bytes.length,
): DerNode {
  const counter = { nodes: 0 };
  return readAt(bytes, offset, end, 0, limits, counter);
}

function readAt(
  bytes: Uint8Array,
  offset: number,
  limit: number,
  depth: number,
  limits: DerLimits,
  counter: { nodes: number },
): DerNode {
  if (depth > limits.maxDepth) {
    throw new DerError("der-too-deep", offset, "Nesting too deep");
  }
  counter.nodes += 1;
  if (counter.nodes > limits.maxNodes) {
    throw new DerError("der-too-deep", offset, "Too many nodes");
  }
  const header = readHeader(bytes, offset, limit);
  const base = {
    tagClass: header.tagClass,
    constructed: header.constructed,
    tagNumber: header.tagNumber,
    start: offset,
    contentStart: header.contentStart,
  };

  if (header.length !== null) {
    const contentEnd = header.contentStart + header.length;
    if (contentEnd > limit) {
      throw new DerError(
        "der-truncated",
        offset,
        `Content runs past the end (${String(contentEnd - limit)} bytes missing)`,
      );
    }
    const children: DerNode[] = [];
    if (header.constructed) {
      let position = header.contentStart;
      while (position < contentEnd) {
        const child = readAt(
          bytes,
          position,
          contentEnd,
          depth + 1,
          limits,
          counter,
        );
        children.push(child);
        position = child.end;
      }
    }
    return {
      ...base,
      contentEnd,
      end: contentEnd,
      indefinite: false,
      children,
    };
  }

  // Indefinite length: children until the end-of-contents marker 00 00.
  const children: DerNode[] = [];
  let position = header.contentStart;
  for (;;) {
    if (position + 1 >= limit) {
      throw new DerError("der-truncated", position, "Missing end-of-contents");
    }
    if (bytes[position] === 0 && bytes[position + 1] === 0) {
      return {
        ...base,
        contentEnd: position,
        end: position + 2,
        indefinite: true,
        children,
      };
    }
    const child = readAt(bytes, position, limit, depth + 1, limits, counter);
    children.push(child);
    position = child.end;
  }
}

/** True for a universal node with the given tag number. */
export function isUniversal(
  node: DerNode | undefined,
  tagNumber: number,
): node is DerNode {
  return node?.tagClass === "universal" && node.tagNumber === tagNumber;
}

/** True for a context-specific node [n]. */
export function isContext(
  node: DerNode | undefined,
  tagNumber: number,
): node is DerNode {
  return node?.tagClass === "context" && node.tagNumber === tagNumber;
}

export function content(bytes: Uint8Array, node: DerNode): Uint8Array {
  return bytes.subarray(node.contentStart, node.contentEnd);
}

/** The whole encoding of a node, tag and length included. */
export function encoding(bytes: Uint8Array, node: DerNode): Uint8Array {
  return bytes.subarray(node.start, node.end);
}

/** Dotted form of an OBJECT IDENTIFIER, or null if it is malformed. */
export function readOid(bytes: Uint8Array, node: DerNode): string | null {
  if (!isUniversal(node, UNIVERSAL.OBJECT_IDENTIFIER) || node.constructed) {
    return null;
  }
  return decodeOid(content(bytes, node));
}

/** Dotted form of OID content bytes (also implicitly tagged ones), or null. */
export function decodeOid(data: Uint8Array): string | null {
  if (data.length === 0 || data.length > 64) {
    return null;
  }
  const arcs: number[] = [];
  let value = 0;
  for (const byte of data) {
    if (value === 0 && byte === 0x80) {
      return null; // non-minimal encoding
    }
    value = value * 128 + (byte & 0x7f);
    if (value > Number.MAX_SAFE_INTEGER / 128) {
      return null;
    }
    if ((byte & 0x80) === 0) {
      arcs.push(value);
      value = 0;
    }
  }
  if ((data[data.length - 1] ?? 0x80) & 0x80) {
    return null; // last byte must end an arc
  }
  const [first = 0, ...rest] = arcs;
  const head =
    first < 40 ? [0, first] : first < 80 ? [1, first - 40] : [2, first - 80];
  return [...head, ...rest].join(".");
}

/**
 * Small non-negative INTEGER as a number (e.g. version fields), or null when
 * it is negative, too large or not an INTEGER.
 */
export function readSmallInteger(
  bytes: Uint8Array,
  node: DerNode,
): number | null {
  if (!isUniversal(node, UNIVERSAL.INTEGER) || node.constructed) {
    return null;
  }
  const data = content(bytes, node);
  if (data.length === 0 || data.length > 4 || ((data[0] ?? 0) & 0x80) !== 0) {
    return null;
  }
  let value = 0;
  for (const byte of data) {
    value = value * 256 + byte;
  }
  return value;
}

/** Encodes one node from a tag byte and its content (definite length). */
export function encodeDer(
  tag: number,
  ...parts: readonly Uint8Array[]
): Uint8Array {
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const lengthBytes: number[] = [];
  if (length < 0x80) {
    lengthBytes.push(length);
  } else {
    for (let rest = length; rest > 0; rest = Math.floor(rest / 256)) {
      lengthBytes.unshift(rest % 256);
    }
    lengthBytes.unshift(0x80 | lengthBytes.length);
  }
  const out = new Uint8Array(1 + lengthBytes.length + length);
  out[0] = tag;
  out.set(lengthBytes, 1);
  let position = 1 + lengthBytes.length;
  for (const part of parts) {
    out.set(part, position);
    position += part.length;
  }
  return out;
}

/** Encodes a dotted OBJECT IDENTIFIER. */
export function encodeOid(oid: string): Uint8Array {
  const arcs = oid.split(".").map(Number);
  const [first = 0, second = 0, ...rest] = arcs;
  const bytes: number[] = [];
  for (const arc of [first * 40 + second, ...rest]) {
    const digits: number[] = [];
    let value = arc;
    do {
      digits.unshift(value % 128);
      value = Math.floor(value / 128);
    } while (value > 0);
    digits.forEach((digit, index) => {
      bytes.push(index < digits.length - 1 ? digit | 0x80 : digit);
    });
  }
  return encodeDer(0x06, Uint8Array.from(bytes));
}
