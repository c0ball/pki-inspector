// SPDX-License-Identifier: Apache-2.0
/**
 * Vault adapter (architecture 2.1, step 2; observations on Vault 2.2.2 in the
 * test corpus document). Recognises Vault responses in JSON, with or without
 * the `data` wrapper, and the table output of the CLI, and names the role of
 * each PEM field. Metadata such as `serial_number` is not checked (S-02-10).
 */
import type { VaultRole } from "../model/inputs.ts";
import type { PathSegment } from "./json.ts";

const roleFields: Readonly<Record<string, VaultRole>> = {
  certificate: "certificate",
  issuing_ca: "issuing_ca",
  ca_chain: "ca_chain",
  private_key: "private_key",
  csr: "csr",
};

/** Fields that only Vault PKI responses carry next to the PEM fields. */
const vaultMarkers = [
  "serial_number",
  "private_key_type",
  "issuing_ca",
  "ca_chain",
  "expiration",
  "issuer_id",
  "key_id",
  // vault read pki/cert/<serial> answers with these instead
  "authority_key_id",
  "revocation_time",
];

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function looksLikeVaultData(value: unknown): boolean {
  if (!isRecord(value)) {
    return false;
  }
  const keys = Object.keys(value);
  const pemField = keys.some((key) => key in roleFields);
  return pemField && keys.some((key) => vaultMarkers.includes(key));
}

/**
 * Where the Vault fields sit: `[]` for a bare response (e.g. `jq .data`),
 * `["data"]` for the CLI and API wrapper, null if this is not Vault.
 */
export function vaultDataPath(root: unknown): readonly string[] | null {
  if (isRecord(root) && looksLikeVaultData(root.data)) {
    return ["data"];
  }
  if (looksLikeVaultData(root)) {
    return [];
  }
  return null;
}

/** Role of a string inside a Vault response, from its path. */
export function vaultRoleOf(
  dataPath: readonly string[],
  segments: readonly PathSegment[],
): VaultRole | undefined {
  if (!dataPath.every((part, index) => segments[index] === part)) {
    return undefined;
  }
  const field = segments[dataPath.length];
  return typeof field === "string" ? roleFields[field] : undefined;
}

export interface VaultTableRow {
  readonly field: string;
  /** Offsets of the row in the text: from the field name to the next row. */
  readonly start: number;
  readonly end: number;
}

/**
 * Rows of a Vault CLI table. The table starts with a `Key  Value` header and a
 * `---  -----` rule; a row starts with a field name at the beginning of a line
 * followed by at least two spaces. Continuation lines (Base64, END markers)
 * belong to the row above. Returns null if the text is not a Vault table.
 */
export function vaultTableRows(text: string): readonly VaultTableRow[] | null {
  const header = /^Key[ \t]+Value[ \t]*\r?\n-{3}[ \t]+-{5}[ \t]*$/mu.exec(text);
  if (header === null) {
    return null;
  }
  const bodyStart = header.index + header[0].length;
  const rowPattern = /^([a-z][a-z0-9_]*)[ \t]{2,}\S/gmu;
  rowPattern.lastIndex = bodyStart;
  const starts: { field: string; start: number }[] = [];
  for (
    let match = rowPattern.exec(text);
    match !== null;
    match = rowPattern.exec(text)
  ) {
    starts.push({ field: match[1] ?? "", start: match.index });
  }
  return starts.map((row, index) => ({
    field: row.field,
    start: row.start,
    end: starts[index + 1]?.start ?? text.length,
  }));
}

/** Role of the table row that contains `offset`. */
export function vaultRoleAt(
  rows: readonly VaultTableRow[],
  offset: number,
): VaultRole | undefined {
  const row = rows.find((entry) => entry.start <= offset && offset < entry.end);
  return row === undefined ? undefined : roleFields[row.field];
}
