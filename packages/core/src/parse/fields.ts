// SPDX-License-Identifier: Apache-2.0
/**
 * Readers for the primitive ASN.1 values of certificates: strings with their
 * type, times, integers, bit strings. They work on nodes of the strict DER
 * reader (S-03-2) and throw ParseError when a value is not what the
 * structure requires.
 */
import {
  type DerNode,
  UNIVERSAL,
  content,
  isUniversal,
  readOid,
} from "../detect/der.ts";
import type { StringType } from "../model/objects.ts";

export type ParseErrorReason = "der-invalid" | "structure-invalid";

export class ParseError extends Error {
  readonly reason: ParseErrorReason;

  constructor(reason: ParseErrorReason, message: string) {
    super(message);
    this.name = "ParseError";
    this.reason = reason;
  }
}

/** Throws a structure error unless the condition holds. */
export function expect(condition: unknown, what: string): asserts condition {
  if (!condition) {
    throw new ParseError("structure-invalid", what);
  }
}

/** The node, or a structure error naming what was expected. */
export function need<T>(value: T | undefined | null, what: string): T {
  expect(value !== undefined && value !== null, what);
  return value;
}

/** Children of a SEQUENCE (or SET); a structure error otherwise. */
export function sequence(
  node: DerNode | undefined,
  what: string,
  tag: number = UNIVERSAL.SEQUENCE,
): readonly DerNode[] {
  expect(isUniversal(node, tag) && node.constructed, what);
  return node.children;
}

export function oid(
  bytes: Uint8Array,
  node: DerNode | undefined,
  what: string,
): string {
  return need(node === undefined ? null : readOid(bytes, node), what);
}

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

/** An INTEGER of any size: hex of its magnitude and signed decimal. */
export function integer(
  bytes: Uint8Array,
  node: DerNode | undefined,
  what: string,
): {
  readonly hex: string;
  readonly decimal: string;
  readonly negative: boolean;
} {
  expect(isUniversal(node, UNIVERSAL.INTEGER), what);
  return implicitInteger(bytes, node, what);
}

/** An INTEGER whose tag was replaced by an implicit one, e.g. [2] serial. */
export function implicitInteger(
  bytes: Uint8Array,
  node: DerNode,
  what: string,
): {
  readonly hex: string;
  readonly decimal: string;
  readonly negative: boolean;
} {
  expect(!node.constructed, what);
  const data = content(bytes, node);
  expect(data.length > 0, what);
  let value = 0n;
  for (const byte of data) {
    value = value * 256n + BigInt(byte);
  }
  const negative = ((data[0] ?? 0) & 0x80) !== 0;
  if (negative) {
    value -= 1n << BigInt(data.length * 8);
  }
  const magnitude = negative ? -value : value;
  let hex = magnitude.toString(16).toUpperCase();
  if (hex.length % 2 === 1) {
    hex = `0${hex}`;
  }
  return { hex, decimal: value.toString(10), negative };
}

/** A small non-negative INTEGER (versions, path lengths). */
export function smallInteger(
  bytes: Uint8Array,
  node: DerNode | undefined,
  what: string,
): number {
  const value = integer(bytes, node, what);
  expect(!value.negative && value.hex.length <= 8, what);
  return Number.parseInt(value.hex, 16);
}

export function boolean(
  bytes: Uint8Array,
  node: DerNode,
  what: string,
): boolean {
  expect(isUniversal(node, UNIVERSAL.BOOLEAN) && !node.constructed, what);
  const data = content(bytes, node);
  expect(data.length === 1, what);
  return data[0] !== 0;
}

/** Bits of a BIT STRING without the unused-bits byte. */
export function bitString(
  bytes: Uint8Array,
  node: DerNode | undefined,
  what: string,
): { readonly bits: Uint8Array; readonly unused: number } {
  expect(isUniversal(node, UNIVERSAL.BIT_STRING) && !node.constructed, what);
  const data = content(bytes, node);
  const unused = data[0];
  expect(unused !== undefined && unused < 8, what);
  expect(data.length > 1 || unused === 0, what);
  return { bits: data.subarray(1), unused };
}

export function octetString(
  bytes: Uint8Array,
  node: DerNode | undefined,
  what: string,
): Uint8Array {
  expect(isUniversal(node, UNIVERSAL.OCTET_STRING) && !node.constructed, what);
  return content(bytes, node);
}

const stringTypes: Readonly<Record<number, StringType>> = {
  12: "UTF8String",
  19: "PrintableString",
  20: "TeletexString",
  22: "IA5String",
  26: "VisibleString",
  28: "UniversalString",
  30: "BMPString",
};

const utf8 = new (
  globalThis as unknown as {
    TextDecoder: new (label: string) => { decode(input: Uint8Array): string };
  }
).TextDecoder("utf-8");

function decodeUtf16Be(data: Uint8Array): string {
  let out = "";
  for (let index = 0; index + 1 < data.length; index += 2) {
    out += String.fromCharCode(
      ((data[index] ?? 0) << 8) | (data[index + 1] ?? 0),
    );
  }
  return out;
}

function decodeUtf32Be(data: Uint8Array): string {
  let out = "";
  for (let index = 0; index + 3 < data.length; index += 4) {
    const code =
      (((data[index] ?? 0) << 24) |
        ((data[index + 1] ?? 0) << 16) |
        ((data[index + 2] ?? 0) << 8) |
        (data[index + 3] ?? 0)) >>>
      0;
    out += code <= 0x10ffff ? String.fromCodePoint(code) : "�";
  }
  return out;
}

function decodeLatin1(data: Uint8Array): string {
  return Array.from(data, (byte) => String.fromCharCode(byte)).join("");
}

/**
 * A directory string with its type, or null when the node is not a string.
 * TeletexString is read as Latin-1, as OpenSSL and browsers do. Invalid
 * UTF-8 becomes U+FFFD; the display marks it (UnsafeText).
 */
export function directoryString(
  bytes: Uint8Array,
  node: DerNode,
): { readonly value: string; readonly stringType: StringType } | null {
  if (node.tagClass !== "universal" || node.constructed) {
    return null;
  }
  const stringType = stringTypes[node.tagNumber];
  if (stringType === undefined) {
    return null;
  }
  const data = content(bytes, node);
  switch (stringType) {
    case "BMPString":
      return { value: decodeUtf16Be(data), stringType };
    case "UniversalString":
      return { value: decodeUtf32Be(data), stringType };
    case "TeletexString":
      return { value: decodeLatin1(data), stringType };
    case "UTF8String":
      return { value: utf8.decode(data), stringType };
    default:
      return { value: decodeLatin1(data), stringType };
  }
}

/** An IA5String (dNSName, URI, rfc822Name in implicit form: any primitive). */
export function ascii(bytes: Uint8Array, node: DerNode): string {
  return decodeLatin1(content(bytes, node));
}

const pad = (value: number, length = 2): string =>
  String(value).padStart(length, "0");

/**
 * UTCTime or GeneralizedTime as ISO 8601 (UTC). RFC 5280, 4.1.2.5: UTCTime
 * years from 50 mean 19xx. Fractions of a second are kept, though RFC 5280
 * forbids them.
 */
export function time(
  bytes: Uint8Array,
  node: DerNode | undefined,
  what: string,
): string {
  const isUtc = isUniversal(node, UNIVERSAL.UTC_TIME);
  expect(
    (isUtc || isUniversal(node, UNIVERSAL.GENERALIZED_TIME)) &&
      !node.constructed,
    what,
  );
  const text = decodeLatin1(content(bytes, node));
  const match = isUtc
    ? /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/.exec(text)
    : /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\.\d{1,9})?Z$/.exec(text);
  expect(match !== null, what);
  const [
    ,
    yearText = "",
    month = "",
    day = "",
    hour = "",
    minute = "",
    second = "",
    fraction,
  ] = match;
  let year = Number(yearText);
  if (isUtc) {
    year += year >= 50 ? 1900 : 2000;
  }
  const millis =
    fraction === undefined ? "" : fraction.slice(0, 4).padEnd(4, "0");
  const iso = `${pad(year, 4)}-${month}-${day}T${hour}:${minute}:${second}${millis}Z`;
  expect(!Number.isNaN(Date.parse(iso)), what);
  const parsed = new Date(iso);
  expect(
    parsed.getUTCMonth() + 1 === Number(month) &&
      parsed.getUTCDate() === Number(day),
    what,
  );
  return iso;
}

/** True when every node in the tree has a definite, minimal length (DER). */
export function isDer(bytes: Uint8Array, node: DerNode): boolean {
  if (node.indefinite) {
    return false;
  }
  const length = node.contentEnd - node.contentStart;
  let tagLength = 1;
  if (node.tagNumber >= 31) {
    tagLength += Math.max(1, Math.ceil(Math.log2(node.tagNumber + 1) / 7));
  }
  const lengthBytes =
    length < 0x80 ? 1 : 1 + Math.ceil(Math.log2(length + 1) / 8);
  if (node.contentStart - node.start !== tagLength + lengthBytes) {
    return false;
  }
  return node.children.every((child) => isDer(bytes, child));
}

/** True for a context-specific [n] node (no type narrowing, for if-chains). */
export function hasTag(node: DerNode, tagNumber: number): boolean {
  return node.tagClass === "context" && node.tagNumber === tagNumber;
}
