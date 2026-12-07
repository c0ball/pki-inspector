// SPDX-License-Identifier: Apache-2.0
/**
 * Text or binary (S-02-8): text is valid UTF-8 (a BOM is dropped) or starts
 * with a UTF-16 byte order mark. Control characters other than tab, line
 * feed, carriage return and form feed mark the input as binary, so DER that
 * happens to be valid UTF-8 is not taken for text.
 */

export type TextEncodingName = "utf-8" | "utf-16le" | "utf-16be";

/**
 * TextDecoder exists in browsers, workers and Node alike, but the core is
 * compiled without DOM types; this is the part it uses.
 */
interface StrictTextDecoder {
  decode(bytes: Uint8Array): string;
}
type TextDecoderConstructor = new (
  label: string,
  options: { fatal: boolean; ignoreBOM: boolean },
) => StrictTextDecoder;

const TextDecoderImpl = (
  globalThis as unknown as { TextDecoder: TextDecoderConstructor }
).TextDecoder;

export type DecodedInput =
  | {
      readonly kind: "text";
      readonly text: string;
      readonly encoding: TextEncodingName;
      readonly bom: boolean;
    }
  | { readonly kind: "binary" };

function decode(bytes: Uint8Array, encoding: TextEncodingName): string | null {
  try {
    return new TextDecoderImpl(encoding, {
      fatal: true,
      ignoreBOM: true,
    }).decode(bytes);
  } catch {
    return null;
  }
}

// eslint-disable-next-line no-control-regex -- the point is to find controls
const binaryControls = /[\u0000-\u0008\u000b\u000e-\u001f\u007f]/u;

export function decodeInput(bytes: Uint8Array): DecodedInput {
  let encoding: TextEncodingName = "utf-8";
  let body = bytes;
  let bom = false;
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    body = bytes.subarray(3);
    bom = true;
  } else if (bytes[0] === 0xff && bytes[1] === 0xfe) {
    encoding = "utf-16le";
    body = bytes.subarray(2);
    bom = true;
  } else if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    encoding = "utf-16be";
    body = bytes.subarray(2);
    bom = true;
  }
  const text = decode(body, encoding);
  if (text === null || binaryControls.test(text)) {
    return { kind: "binary" };
  }
  return { kind: "text", text, encoding, bom };
}
