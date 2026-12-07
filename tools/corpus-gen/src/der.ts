// SPDX-License-Identifier: Apache-2.0

/**
 * Minimal DER helpers for building corpus fixtures. Only single-byte tags and
 * definite lengths are supported, which covers everything the generators
 * touch. Not meant for parsing untrusted input; the app has its own parser.
 */

export interface Tlv {
  readonly tag: number;
  /** Offset of the tag byte. */
  readonly start: number;
  /** Offset of the first content byte. */
  readonly contentStart: number;
  readonly length: number;
  /** Offset after the last content byte. */
  readonly end: number;
}

export const TAG = {
  INTEGER: 0x02,
  BIT_STRING: 0x03,
  OCTET_STRING: 0x04,
  OBJECT_IDENTIFIER: 0x06,
  SEQUENCE: 0x30,
  CONTEXT_0: 0xa0,
  CONTEXT_1: 0xa1,
} as const;

export function readTlv(bytes: Uint8Array, offset: number): Tlv {
  const tag = bytes[offset];
  const first = bytes[offset + 1];
  if (tag === undefined || first === undefined) {
    throw new RangeError(`Truncated TLV at offset ${String(offset)}`);
  }
  if ((tag & 0x1f) === 0x1f) {
    throw new RangeError("Multi-byte tags are not supported");
  }
  let length: number;
  let contentStart: number;
  if (first < 0x80) {
    length = first;
    contentStart = offset + 2;
  } else {
    const count = first & 0x7f;
    if (count === 0 || count > 4) {
      throw new RangeError(
        `Unsupported length encoding at offset ${String(offset)}`,
      );
    }
    length = 0;
    for (let index = 0; index < count; index += 1) {
      const byte = bytes[offset + 2 + index];
      if (byte === undefined) {
        throw new RangeError(`Truncated length at offset ${String(offset)}`);
      }
      length = length * 256 + byte;
    }
    contentStart = offset + 2 + count;
  }
  const end = contentStart + length;
  if (end > bytes.length) {
    throw new RangeError(`TLV at offset ${String(offset)} exceeds the input`);
  }
  return { tag, start: offset, contentStart, length, end };
}

/** Direct children of a constructed TLV. */
export function children(bytes: Uint8Array, parent: Tlv): Tlv[] {
  const result: Tlv[] = [];
  let offset = parent.contentStart;
  while (offset < parent.end) {
    const child = readTlv(bytes, offset);
    result.push(child);
    offset = child.end;
  }
  return result;
}

export function encodeLength(length: number): Uint8Array {
  if (length < 0x80) {
    return Uint8Array.of(length);
  }
  const digits: number[] = [];
  for (let rest = length; rest > 0; rest = Math.floor(rest / 256)) {
    digits.unshift(rest % 256);
  }
  return Uint8Array.of(0x80 | digits.length, ...digits);
}

export function encodeTlv(tag: number, content: Uint8Array): Uint8Array {
  const length = encodeLength(content.length);
  const result = new Uint8Array(1 + length.length + content.length);
  result[0] = tag;
  result.set(length, 1);
  result.set(content, 1 + length.length);
  return result;
}

export function concat(parts: readonly Uint8Array[]): Uint8Array {
  const result = new Uint8Array(
    parts.reduce((sum, part) => sum + part.length, 0),
  );
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

const slice = (bytes: Uint8Array, tlv: Tlv): Uint8Array =>
  bytes.subarray(tlv.start, tlv.end);

/**
 * Removes the optional `publicKey [1]` from the ECPrivateKey (RFC 5915) inside
 * a PKCS#8 PrivateKeyInfo. Importers then have to derive the public point
 * themselves, which is exactly the case the browser test covers.
 */
export function stripEcPublicKey(pkcs8: Uint8Array): Uint8Array {
  const outer = readTlv(pkcs8, 0);
  const [version, algorithm, privateKey, ...rest] = children(pkcs8, outer);
  if (
    outer.tag !== TAG.SEQUENCE ||
    version?.tag !== TAG.INTEGER ||
    algorithm?.tag !== TAG.SEQUENCE ||
    privateKey?.tag !== TAG.OCTET_STRING
  ) {
    throw new Error("Not a PKCS#8 PrivateKeyInfo");
  }
  const inner = pkcs8.subarray(privateKey.contentStart, privateKey.end);
  const ecPrivateKey = readTlv(inner, 0);
  if (ecPrivateKey.tag !== TAG.SEQUENCE) {
    throw new Error("Not an ECPrivateKey");
  }
  const kept = children(inner, ecPrivateKey)
    .filter((field) => field.tag !== TAG.CONTEXT_1)
    .map((field) => slice(inner, field));
  const newInner = encodeTlv(TAG.SEQUENCE, concat(kept));
  return encodeTlv(
    TAG.SEQUENCE,
    concat([
      slice(pkcs8, version),
      slice(pkcs8, algorithm),
      encodeTlv(TAG.OCTET_STRING, newInner),
      ...rest.map((field) => slice(pkcs8, field)),
    ]),
  );
}

/** Whether the ECPrivateKey inside a PKCS#8 structure carries `publicKey [1]`. */
export function hasEmbeddedEcPublicKey(pkcs8: Uint8Array): boolean {
  const outer = readTlv(pkcs8, 0);
  const privateKey = children(pkcs8, outer)[2];
  if (privateKey === undefined) {
    return false;
  }
  const inner = pkcs8.subarray(privateKey.contentStart, privateKey.end);
  return children(inner, readTlv(inner, 0)).some(
    (field) => field.tag === TAG.CONTEXT_1,
  );
}
