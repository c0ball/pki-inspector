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
 * Hex bytes in lines of `bytesPerLine`, so a 32-byte SHA-256 fingerprint
 * reads as two even lines instead of wrapping at a random byte.
 */
export function hexLines(hex: string, bytesPerLine = 16): readonly string[] {
  const bytes = groupHex(hex)
    .split(" ")
    .filter((byte) => byte !== "");
  const lines: string[] = [];
  for (let i = 0; i < bytes.length; i += bytesPerLine) {
    lines.push(bytes.slice(i, i + bytesPerLine).join(" "));
  }
  return lines;
}

/** Serial number as decimal, from its hex form (arbitrary length). */
export function hexToDecimal(hex: string): string {
  const clean = hex.replace(/[^0-9a-f]/giu, "");
  return clean === "" ? "" : BigInt(`0x${clean}`).toString(10);
}
