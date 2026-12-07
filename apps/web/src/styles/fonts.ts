// SPDX-License-Identifier: Apache-2.0
/**
 * Self-hosted fonts (decision S-01b-7), Latin and Latin Extended only: the
 * weight axis of Instrument Sans (no italic, no width axis) and the single
 * regular cut of Fragment Mono. Imported from JavaScript, so the license scan
 * sees the font packages as dependencies.
 */
import "@fontsource-variable/instrument-sans/wght.css";
import monoLatin from "@fontsource/fragment-mono/files/fragment-mono-latin-400-normal.woff2";
import monoLatinExt from "@fontsource/fragment-mono/files/fragment-mono-latin-ext-400-normal.woff2";

// Fontsource declares Fragment Mono without unicode-range, so each file
// claims every character and browsers pick one at random. Registering the
// faces here gives each file its range (from the package's unicode.json).
const monoFaces = [
  {
    url: monoLatin,
    range:
      "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD",
  },
  {
    url: monoLatinExt,
    range:
      "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF",
  },
].map(
  ({ url, range }) =>
    new FontFace("Fragment Mono", `url("${url}") format("woff2")`, {
      weight: "400",
      style: "normal",
      display: "swap",
      unicodeRange: range,
    }),
);

let registered = false;

/**
 * Registers and loads every font file at startup instead of on first use.
 * Browsers fetch a subset only when a character needs it; without this, a
 * certificate name with "ł" would trigger a request after loading and tell
 * the server which scripts the input contains. With it, all requests happen
 * while the page loads (principle: no requests after loading).
 */
export function loadAllFonts(): Promise<unknown> {
  if (!registered) {
    for (const face of monoFaces) {
      document.fonts.add(face);
    }
    registered = true;
  }
  const sans = '400 1em "Instrument Sans Variable"';
  return Promise.all([
    // One request per subset: a combined sample lets WebKit settle for one.
    document.fonts.load(sans, "A"),
    document.fonts.load(sans, "Ā"),
    ...monoFaces.map((face) => face.load()),
  ]).catch(() => undefined);
}
