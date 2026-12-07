// SPDX-License-Identifier: Apache-2.0
/**
 * Strings from certificates are untrusted (architecture 2.4). Control,
 * direction-changing and invisible characters are shown as visible marks
 * instead of being rendered, so a name cannot hide text, reorder itself or
 * look like a different name.
 */

export type TextSegment =
  | { readonly kind: "text"; readonly text: string }
  | {
      readonly kind: "unsafe";
      readonly char: string;
      /** e.g. "U+202E" */
      readonly code: string;
      /** Unicode name, or a general description for unnamed controls. */
      readonly name: string;
    };

const names: Readonly<Record<number, string>> = {
  0x00: "NULL",
  0x09: "CHARACTER TABULATION",
  0x0a: "LINE FEED",
  0x0d: "CARRIAGE RETURN",
  0x1b: "ESCAPE",
  0x7f: "DELETE",
  0xad: "SOFT HYPHEN",
  0x061c: "ARABIC LETTER MARK",
  0x180e: "MONGOLIAN VOWEL SEPARATOR",
  0x200b: "ZERO WIDTH SPACE",
  0x200c: "ZERO WIDTH NON-JOINER",
  0x200d: "ZERO WIDTH JOINER",
  0x200e: "LEFT-TO-RIGHT MARK",
  0x200f: "RIGHT-TO-LEFT MARK",
  0x2028: "LINE SEPARATOR",
  0x2029: "PARAGRAPH SEPARATOR",
  0x202a: "LEFT-TO-RIGHT EMBEDDING",
  0x202b: "RIGHT-TO-LEFT EMBEDDING",
  0x202c: "POP DIRECTIONAL FORMATTING",
  0x202d: "LEFT-TO-RIGHT OVERRIDE",
  0x202e: "RIGHT-TO-LEFT OVERRIDE",
  0x2060: "WORD JOINER",
  0x2066: "LEFT-TO-RIGHT ISOLATE",
  0x2067: "RIGHT-TO-LEFT ISOLATE",
  0x2068: "FIRST STRONG ISOLATE",
  0x2069: "POP DIRECTIONAL ISOLATE",
  0xfeff: "ZERO WIDTH NO-BREAK SPACE",
  0xfffd: "REPLACEMENT CHARACTER",
};

/** True for characters that must never be rendered as they are. */
export function isUnsafeCodePoint(cp: number): boolean {
  return (
    cp <= 0x1f || // C0 controls
    (cp >= 0x7f && cp <= 0x9f) || // DEL and C1 controls
    cp === 0xad ||
    cp === 0x061c ||
    cp === 0x180e ||
    (cp >= 0x200b && cp <= 0x200f) ||
    (cp >= 0x2028 && cp <= 0x202e) ||
    (cp >= 0x2060 && cp <= 0x2064) ||
    (cp >= 0x2066 && cp <= 0x206f) ||
    cp === 0xfeff ||
    cp === 0xfffd ||
    (cp >= 0xfff9 && cp <= 0xfffb) || // interlinear annotation
    (cp >= 0xe0000 && cp <= 0xe007f) // tags
  );
}

export function codeLabel(cp: number): string {
  return `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`;
}

function nameOf(cp: number): string {
  const known = names[cp];
  if (known !== undefined) {
    return known;
  }
  if (cp <= 0x1f || (cp >= 0x7f && cp <= 0x9f)) {
    return "CONTROL CHARACTER";
  }
  if (cp >= 0xe0000) {
    return "TAG CHARACTER";
  }
  return "FORMAT CHARACTER";
}

/** Splits a string into plain text and unsafe characters, in order. */
export function segmentUnsafe(value: string): readonly TextSegment[] {
  const segments: TextSegment[] = [];
  let text = "";
  for (const char of value) {
    const cp = char.codePointAt(0) ?? 0;
    if (isUnsafeCodePoint(cp)) {
      if (text !== "") {
        segments.push({ kind: "text", text });
        text = "";
      }
      segments.push({
        kind: "unsafe",
        char,
        code: codeLabel(cp),
        name: nameOf(cp),
      });
    } else {
      text += char;
    }
  }
  if (text !== "") {
    segments.push({ kind: "text", text });
  }
  return segments;
}

export function countUnsafe(value: string): number {
  return segmentUnsafe(value).filter((segment) => segment.kind === "unsafe")
    .length;
}
