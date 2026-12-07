// SPDX-License-Identifier: Apache-2.0

/**
 * Splits a hex string into byte pairs separated by spaces, e.g. for
 * fingerprints and key identifiers: "AEE2FD" → "AE E2 FD". Case is kept;
 * separators in the input (colons, spaces) are ignored.
 */
export function groupHex(hex: string): string {
  const clean = hex.replace(/[^0-9a-f]/giu, "");
  return clean.match(/.{1,2}/gu)?.join(" ") ?? "";
}

/**
 * Hex bytes in even lines of at most `maxBytesPerLine`, so a 32-byte SHA-256
 * fingerprint reads as 16 + 16 and a 20-byte SHA-1 as 10 + 10, instead of
 * wrapping at a random byte.
 */
export function hexLines(hex: string, maxBytesPerLine = 16): readonly string[] {
  const bytes = groupHex(hex)
    .split(" ")
    .filter((byte) => byte !== "");
  if (bytes.length === 0) {
    return [];
  }
  const lineCount = Math.ceil(bytes.length / maxBytesPerLine);
  const perLine = Math.ceil(bytes.length / lineCount);
  const lines: string[] = [];
  for (let i = 0; i < bytes.length; i += perLine) {
    lines.push(bytes.slice(i, i + perLine).join(" "));
  }
  return lines;
}

/** Serial number as decimal, from its hex form (arbitrary length). */
export function hexToDecimal(hex: string): string {
  const clean = hex.replace(/[^0-9a-f]/giu, "");
  return clean === "" ? "" : BigInt(`0x${clean}`).toString(10);
}
