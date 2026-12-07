// SPDX-License-Identifier: Apache-2.0
/**
 * Strict Base64 (RFC 4648, standard alphabet). The caller removes
 * whitespace first; padding may be missing and is reported separately.
 */

const alphabet =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const values = new Int16Array(128).fill(-1);
for (let index = 0; index < alphabet.length; index += 1) {
  values[alphabet.charCodeAt(index)] = index;
}

export type Base64Result =
  | {
      readonly ok: true;
      readonly bytes: Uint8Array;
      readonly paddingAdded: boolean;
    }
  | { readonly ok: false };

/** Only Base64 characters and padding, nothing else. */
export function isBase64Text(text: string): boolean {
  return /^[A-Za-z0-9+/]*={0,2}$/u.test(text);
}

export function decodeBase64(clean: string): Base64Result {
  if (!isBase64Text(clean)) {
    return { ok: false };
  }
  const unpadded = clean.replace(/=+$/u, "");
  const padding = clean.length - unpadded.length;
  const remainder = unpadded.length % 4;
  if (remainder === 1) {
    return { ok: false };
  }
  const paddingAdded = remainder !== 0 && padding === 0;
  if (padding !== 0 && (unpadded.length + padding) % 4 !== 0) {
    return { ok: false };
  }
  const out = new Uint8Array(Math.floor((unpadded.length * 3) / 4));
  let buffer = 0;
  let bits = 0;
  let position = 0;
  for (let index = 0; index < unpadded.length; index += 1) {
    const value = values[unpadded.charCodeAt(index)] ?? -1;
    if (value < 0) {
      return { ok: false };
    }
    buffer = (buffer << 6) | value;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[position] = (buffer >> bits) & 0xff;
      position += 1;
    }
  }
  return { ok: true, bytes: out, paddingAdded };
}
