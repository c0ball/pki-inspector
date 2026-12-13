// SPDX-License-Identifier: Apache-2.0
/**
 * Links to the source of a finding (V-07-2, S-07-6): RFC sections on
 * rfc-editor.org, X.690 on the ITU's page, announcements and guidance at the
 * fixed address the catalog gives them (S-09-5). Opening one is a navigation
 * in a new tab, never a request of the app.
 */
import type { FindingSource } from "./types.ts";

export type SourcePart =
  | {
      readonly kind: "link";
      readonly text: string;
      readonly href: string;
      readonly document: string;
      readonly section?: string;
    }
  | { readonly kind: "text"; readonly text: string };

const ITU: Readonly<Record<string, string>> = {
  "X.690": "https://www.itu.int/rec/T-REC-X.690",
};

const isDigit = (char: string | undefined): boolean =>
  char !== undefined && char >= "0" && char <= "9";

/**
 * Length of a leading section number such as `6.1.3` in `6.1.3 (a)(1)`; one
 * pass without backtracking, so no input can make it slow.
 */
export function sectionNumberLength(text: string): number {
  let end = 0;
  let position = 0;
  while (isDigit(text[position])) {
    while (isDigit(text[position])) {
      position += 1;
    }
    end = position;
    if (text[position] === "." && isDigit(text[position + 1])) {
      position += 1;
    } else {
      break;
    }
  }
  return end;
}

/** The source as links and plain text, in reading order. */
export function sourceParts(source: FindingSource): SourcePart[] {
  if (source.url !== undefined) {
    return [
      {
        kind: "link",
        text: [source.document, source.section].filter(Boolean).join(", "),
        href: source.url,
        document: source.document,
        ...(source.section === undefined ? {} : { section: source.section }),
      },
    ];
  }
  const rfc = /^RFC (\d+)$/u.exec(source.document)?.[1];
  const base =
    rfc === undefined
      ? ITU[source.document]
      : `https://www.rfc-editor.org/rfc/rfc${rfc}.html`;
  if (base === undefined) {
    const text = [source.document, source.section].filter(Boolean).join(", ");
    return [{ kind: "text", text }];
  }
  if (source.section === undefined || rfc === undefined) {
    return [
      {
        kind: "link",
        text: [source.document, source.section].filter(Boolean).join(", "),
        href: base,
        document: source.document,
      },
    ];
  }
  const parts: SourcePart[] = [];
  source.section.split(" and ").forEach((piece, index) => {
    if (index > 0) {
      parts.push({ kind: "text", text: " and " });
    }
    const length = sectionNumberLength(piece);
    if (length === 0) {
      parts.push({ kind: "text", text: piece });
      return;
    }
    const number = piece.slice(0, length);
    parts.push({
      kind: "link",
      text: index === 0 ? `${source.document}, ${number}` : number,
      href: `${base}#section-${number}`,
      document: source.document,
      section: number,
    });
    const rest = piece.slice(length);
    if (rest !== "") {
      parts.push({ kind: "text", text: rest });
    }
  });
  return parts;
}
