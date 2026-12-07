// SPDX-License-Identifier: Apache-2.0
/**
 * Tolerant PEM scanner (architecture 2.1, step 3; E4). Finds blocks anywhere
 * in a text, also between foreign text (`openssl s_client`, `x509 -text`,
 * "Bag Attributes", Vault tables) and in the list format of the Vault CLI
 * (`[` before the first block, END and the next BEGIN in one line, `]` after
 * the last). Repairs are applied and recorded (S-02-9); CRLF, text around
 * blocks and the Vault list format are not repairs.
 */
import { decodeBase64 } from "./base64.ts";

export type RepairKind =
  | "escaped-newlines"
  | "missing-line-breaks"
  | "whitespace"
  | "line-length"
  | "padding";

export type PemBlockResult =
  | { readonly ok: true; readonly bytes: Uint8Array }
  | {
      readonly ok: false;
      readonly reason: "base64-invalid" | "pem-end-missing";
    };

export interface PemBlock {
  /** Position among the blocks of this text, from 0. */
  readonly index: number;
  readonly label: string;
  /** Offsets in the scanned text: BEGIN marker to the end of the END marker. */
  readonly start: number;
  readonly end: number;
  /** 1-based lines of the BEGIN and END markers. */
  readonly lineStart: number;
  readonly lineEnd: number;
  /** RFC 1421 headers such as Proc-Type and DEK-Info. */
  readonly headers: Readonly<Record<string, string>>;
  readonly repairs: readonly RepairKind[];
  readonly result: PemBlockResult;
}

export interface PemScan {
  readonly blocks: readonly PemBlock[];
  /** True if more blocks were found than `maxBlocks` allowed. */
  readonly truncated: boolean;
  /** Text outside all blocks, whitespace and Vault list brackets removed. */
  readonly outside: string;
}

const beginPattern = /-----BEGIN ([A-Z0-9][A-Z0-9 #/_.-]*?)-----/gu;
const lineLength = 64;

function lineOf(offset: number, lineStarts: readonly number[]): number {
  // Binary search over the start offsets of all lines.
  let low = 0;
  let high = lineStarts.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if ((lineStarts[middle] ?? 0) <= offset) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }
  return low + 1;
}

function lineStartsOf(text: string): number[] {
  const starts = [0];
  for (let index = 0; index < text.length; index += 1) {
    if (text.charCodeAt(index) === 10) {
      starts.push(index + 1);
    }
  }
  return starts;
}

interface Body {
  readonly headers: Record<string, string>;
  readonly base64: string;
  readonly repairs: RepairKind[];
}

/** Splits headers from Base64, cleans the Base64 and records repairs. */
function readBody(raw: string): Body {
  const repairs: RepairKind[] = [];
  let body = raw;
  if (/\\r\\n|\\n/u.test(body)) {
    body = body.replace(/\\r\\n|\\n/gu, "\n");
    repairs.push("escaped-newlines");
  }
  const lines = body
    .replace(/\r\n?/gu, "\n")
    .split("\n")
    .filter((line, index, all) => {
      // Ignore the empty rest of the BEGIN line and of the END line.
      const edge = index === 0 || index === all.length - 1;
      return !(edge && line.trim() === "");
    });

  const headers: Record<string, string> = {};
  let first = 0;
  if (lines.some((line) => /^[A-Za-z-]+:/u.test(line.trim()))) {
    while (
      first < lines.length &&
      /^[A-Za-z-]+:/u.test((lines[first] ?? "").trim())
    ) {
      const line = (lines[first] ?? "").trim();
      const colon = line.indexOf(":");
      headers[line.slice(0, colon)] = line.slice(colon + 1).trim();
      first += 1;
    }
    while (first < lines.length && (lines[first] ?? "").trim() === "") {
      first += 1;
    }
  }
  const dataLines = lines.slice(first).filter((line) => line.trim() !== "");

  if (
    dataLines.length === 1 &&
    (dataLines[0] ?? "").trim().length > lineLength
  ) {
    repairs.push("missing-line-breaks");
  } else if (dataLines.length > 0) {
    if (
      dataLines.some((line) => line !== line.trim() || /\s/u.test(line.trim()))
    ) {
      repairs.push("whitespace");
    }
    const wrong = dataLines
      .slice(0, -1)
      .some((line) => line.trim().length !== lineLength);
    const lastTooLong =
      (dataLines[dataLines.length - 1] ?? "").trim().length > lineLength;
    if (wrong || lastTooLong) {
      repairs.push("line-length");
    }
  }
  return {
    headers,
    base64: dataLines.join("").replace(/\s+/gu, ""),
    repairs,
  };
}

/**
 * Scans a text for PEM blocks. At most `maxBlocks` blocks are read; the rest
 * is reported through `truncated` (S-02-7: 500 fragments per input).
 */
export function scanPem(text: string, maxBlocks = 500): PemScan {
  const lineStarts = lineStartsOf(text);
  const blocks: PemBlock[] = [];
  const consumed: [number, number][] = [];
  let truncated = false;

  beginPattern.lastIndex = 0;
  for (
    let match = beginPattern.exec(text);
    match !== null;
    match = beginPattern.exec(text)
  ) {
    if (blocks.length === maxBlocks) {
      truncated = true;
      break;
    }
    const label = match[1] ?? "";
    const start = match.index;
    const bodyStart = start + match[0].length;
    const endMarker = `-----END ${label}-----`;
    const endIndex = text.indexOf(endMarker, bodyStart);
    const nextBegin = text.indexOf("-----BEGIN ", bodyStart);

    if (endIndex === -1 || (nextBegin !== -1 && nextBegin < endIndex)) {
      // No END before the next block: read nothing, say so.
      const end = nextBegin === -1 ? text.length : nextBegin;
      blocks.push({
        index: blocks.length,
        label,
        start,
        end,
        lineStart: lineOf(start, lineStarts),
        lineEnd: lineOf(Math.max(start, end - 1), lineStarts),
        headers: {},
        repairs: [],
        result: { ok: false, reason: "pem-end-missing" },
      });
      consumed.push([start, end]);
      beginPattern.lastIndex = end;
      continue;
    }

    const end = endIndex + endMarker.length;
    const body = readBody(text.slice(bodyStart, endIndex));
    const decoded = decodeBase64(body.base64);
    const repairs = [...body.repairs];
    if (decoded.ok && decoded.paddingAdded) {
      repairs.push("padding");
    }
    blocks.push({
      index: blocks.length,
      label,
      start,
      end,
      lineStart: lineOf(start, lineStarts),
      lineEnd: lineOf(endIndex, lineStarts),
      headers: body.headers,
      repairs,
      result:
        decoded.ok && decoded.bytes.length > 0
          ? { ok: true, bytes: decoded.bytes }
          : { ok: false, reason: "base64-invalid" },
    });
    consumed.push([start, end]);
    beginPattern.lastIndex = end;
  }

  let outside = "";
  let position = 0;
  for (const [start, end] of consumed) {
    outside += `${text.slice(position, start)}\n`;
    position = end;
  }
  if (!truncated) {
    outside += text.slice(position);
  }
  return {
    blocks,
    truncated,
    outside: outside.replace(/[[\]\s]+/gu, " ").trim(),
  };
}
