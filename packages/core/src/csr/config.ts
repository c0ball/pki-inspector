// SPDX-License-Identifier: Apache-2.0
/**
 * An OpenSSL configuration that rebuilds the CSR of a certificate with the
 * user's own key (V-07-3 b, V-07-5, S-07-4):
 *
 *   openssl req -new -key <name>.key -config <name>.cnf -out <name>.csr
 *
 * Values are escaped for OpenSSL's config parser; control characters cannot
 * be escaped there, so such a certificate gets no configuration.
 */
import { content, decodeOid, readNode } from "../detect/der.ts";
import type {
  CertificateObject,
  ExtensionInfo,
  RelativeDistinguishedNameValue,
} from "../model/objects.ts";
import { ascii, directoryString } from "../parse/fields.ts";
import { parseName } from "../parse/name.ts";
import { csrFileBase, requestableExtensions } from "./build.ts";

/** What the configuration cannot carry over exactly (S-07-4). */
export type CsrConfigNote =
  | "value-too-long"
  | "string-types"
  | "multi-valued-rdn"
  | "custom-attribute"
  | "other-name-skipped"
  | "other-san-skipped";

export type CsrConfig =
  | {
      readonly ok: true;
      readonly config: string;
      readonly command: string;
      readonly fileBase: string;
      readonly notes: readonly CsrConfigNote[];
    }
  | { readonly ok: false; readonly reason: "control-characters" };

/** DN attribute names OpenSSL knows (OBJ_txt2nid). */
const OPENSSL_NAMES: Readonly<Record<string, string>> = {
  "2.5.4.3": "CN",
  "2.5.4.4": "SN",
  "2.5.4.5": "serialNumber",
  "2.5.4.6": "C",
  "2.5.4.7": "L",
  "2.5.4.8": "ST",
  "2.5.4.9": "street",
  "2.5.4.10": "O",
  "2.5.4.11": "OU",
  "2.5.4.12": "title",
  "2.5.4.15": "businessCategory",
  "2.5.4.17": "postalCode",
  "2.5.4.42": "GN",
  "2.5.4.43": "initials",
  "2.5.4.44": "generationQualifier",
  "2.5.4.46": "dnQualifier",
  "2.5.4.65": "pseudonym",
  "2.5.4.97": "organizationIdentifier",
  "1.2.840.113549.1.9.1": "emailAddress",
  "0.9.2342.19200300.100.1.1": "UID",
  "0.9.2342.19200300.100.1.25": "DC",
  "1.3.6.1.4.1.311.60.2.1.1": "jurisdictionL",
  "1.3.6.1.4.1.311.60.2.1.2": "jurisdictionST",
  "1.3.6.1.4.1.311.60.2.1.3": "jurisdictionC",
};

/** OpenSSL's upper bounds per attribute (a_strnid.c); longer values fail. */
const OPENSSL_MAX_LENGTH: Readonly<Record<string, number>> = {
  "2.5.4.3": 64,
  "2.5.4.5": 64,
  "2.5.4.6": 2,
  "2.5.4.7": 128,
  "2.5.4.8": 128,
  "2.5.4.10": 64,
  "2.5.4.11": 64,
  "2.5.4.12": 64,
  "1.2.840.113549.1.9.1": 128,
};

const KEY_USAGE_NAMES = [
  "digitalSignature",
  "nonRepudiation",
  "keyEncipherment",
  "dataEncipherment",
  "keyAgreement",
  "keyCertSign",
  "cRLSign",
  "encipherOnly",
  "decipherOnly",
] as const;

const EKU_NAMES: Readonly<Record<string, string>> = {
  "1.3.6.1.5.5.7.3.1": "serverAuth",
  "1.3.6.1.5.5.7.3.2": "clientAuth",
  "1.3.6.1.5.5.7.3.3": "codeSigning",
  "1.3.6.1.5.5.7.3.4": "emailProtection",
  "1.3.6.1.5.5.7.3.8": "timeStamping",
  "1.3.6.1.5.5.7.3.9": "OCSPSigning",
};

class ControlCharacters extends Error {}

// eslint-disable-next-line no-control-regex -- control characters are what we look for
const CONTROL = /[\u0000-\u001f\u007f]/u;

/** Escapes a value for OpenSSL's config parser (V-07-5). */
export function escapeConfigValue(value: string): string {
  if (CONTROL.test(value)) {
    throw new ControlCharacters();
  }
  return value.replace(/[\\"'#;$]/gu, (char) => `\\${char}`);
}

class Writer {
  readonly lines: string[] = [];
  readonly notes = new Set<CsrConfigNote>();
  readonly oids = new Map<string, string>();
  readonly sections: string[][] = [];

  /** A name for a DN attribute; unknown ones through `oid_section`. */
  attributeName(type: string): string {
    const known = OPENSSL_NAMES[type];
    if (known !== undefined) {
      return known;
    }
    this.notes.add("custom-attribute");
    let name = this.oids.get(type);
    if (name === undefined) {
      name = `attribute${String(this.oids.size + 1)}`;
      this.oids.set(type, name);
    }
    return name;
  }

  /** DN lines; repeated names get OpenSSL's `0.OU`, `1.OU` prefix. */
  distinguishedName(
    rdns: readonly (readonly RelativeDistinguishedNameValue[])[],
  ): string[] {
    if (rdns.some((rdn) => rdn.length > 1)) {
      this.notes.add("multi-valued-rdn");
    }
    const values = rdns.flat();
    const counts = new Map<string, number>();
    for (const value of values) {
      const name = this.attributeName(value.type);
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    const seen = new Map<string, number>();
    return values.map((value) => {
      if (value.stringType !== "UTF8String") {
        this.notes.add("string-types");
      }
      const limit = OPENSSL_MAX_LENGTH[value.type];
      // OpenSSL counts characters (code points), not bytes.
      if (limit !== undefined && Array.from(value.value).length > limit) {
        this.notes.add("value-too-long");
      }
      const name = this.attributeName(value.type);
      const index = seen.get(name) ?? 0;
      seen.set(name, index + 1);
      const key =
        (counts.get(name) ?? 1) > 1 ? `${String(index)}.${name}` : name;
      return `${key} = ${escapeConfigValue(value.value)}`;
    });
  }
}

const critical = (extension: ExtensionInfo): string =>
  extension.critical ? "critical, " : "";

function keyUsage(extension: ExtensionInfo): string | null {
  if (extension.parsed?.kind !== "keyUsage") {
    return null;
  }
  const names = extension.parsed.usages.map((usage) =>
    usage === "contentCommitment" ? "nonRepudiation" : usage,
  );
  const ordered = KEY_USAGE_NAMES.filter((name) => names.includes(name));
  return `keyUsage = ${critical(extension)}${ordered.join(", ")}`;
}

function extKeyUsage(extension: ExtensionInfo): string | null {
  if (extension.parsed?.kind !== "extKeyUsage") {
    return null;
  }
  const names = extension.parsed.purposes.map(
    (purpose) => EKU_NAMES[purpose] ?? purpose,
  );
  return `extendedKeyUsage = ${critical(extension)}${names.join(", ")}`;
}

function basicConstraints(extension: ExtensionInfo): string | null {
  if (extension.parsed?.kind !== "basicConstraints") {
    return null;
  }
  const { ca, pathLen } = extension.parsed;
  return `basicConstraints = ${critical(extension)}CA:${ca ? "TRUE" : "FALSE"}${
    ca && pathLen !== null ? `, pathlen:${String(pathLen)}` : ""
  }`;
}

function ipText(data: Uint8Array): string | null {
  if (data.length === 4) {
    return Array.from(data).join(".");
  }
  if (data.length === 16) {
    const groups: string[] = [];
    for (let index = 0; index < 16; index += 2) {
      groups.push(
        (((data[index] ?? 0) << 8) | (data[index + 1] ?? 0)).toString(16),
      );
    }
    return groups.join(":");
  }
  return null;
}

/** `[alt_names]` read from the DER, so OIDs and names stay exact. */
function altNames(writer: Writer, extension: ExtensionInfo): string[] {
  const bytes = extension.der;
  const root = readNode(bytes);
  const counters = new Map<string, number>();
  const line = (kind: string, value: string): string => {
    const index = (counters.get(kind) ?? 0) + 1;
    counters.set(kind, index);
    return `${kind}.${String(index)} = ${value}`;
  };
  const lines: string[] = [];
  for (const node of root.children) {
    if (node.tagClass !== "context") {
      writer.notes.add("other-san-skipped");
      continue;
    }
    switch (node.tagNumber) {
      case 1:
        lines.push(line("email", escapeConfigValue(ascii(bytes, node))));
        break;
      case 2:
        lines.push(line("DNS", escapeConfigValue(ascii(bytes, node))));
        break;
      case 6:
        lines.push(line("URI", escapeConfigValue(ascii(bytes, node))));
        break;
      case 7: {
        const ip = ipText(content(bytes, node));
        if (ip === null) {
          writer.notes.add("other-san-skipped");
        } else {
          lines.push(line("IP", ip));
        }
        break;
      }
      case 8: {
        const oid = decodeOid(content(bytes, node));
        if (oid === null) {
          writer.notes.add("other-san-skipped");
        } else {
          lines.push(line("RID", oid));
        }
        break;
      }
      case 4: {
        const name = parseName(bytes, node.children[0], "directoryName");
        const section = `dir_sect${String(writer.sections.length + 1)}`;
        writer.sections.push([
          `[${section}]`,
          ...writer.distinguishedName(name.rdns),
        ]);
        lines.push(line("dirName", section));
        break;
      }
      case 0: {
        const [typeNode, valueNode] = node.children;
        const type =
          typeNode === undefined ? null : decodeOid(content(bytes, typeNode));
        const inner = valueNode?.children[0];
        const text = inner === undefined ? null : directoryString(bytes, inner);
        if (type !== null && text?.stringType === "UTF8String") {
          const value = text.value;
          lines.push(
            line("otherName", `${type};UTF8:${escapeConfigValue(value)}`),
          );
        } else {
          writer.notes.add("other-name-skipped");
        }
        break;
      }
      default:
        writer.notes.add("other-san-skipped");
    }
  }
  return lines;
}

/** The configuration for `openssl req` (V-07-5). */
export function csrConfig(certificate: CertificateObject): CsrConfig {
  const base = csrFileBase(certificate);
  // OpenSSL wants at least one DN field from a config; `-subj /` allows none.
  const empty = certificate.subject.rdns.length === 0 ? " -subj /" : "";
  const command = `openssl req -new -key ${base}.key -config ${base}.cnf${empty} -out ${base}.csr`;
  try {
    const writer = new Writer();
    const dn = writer.distinguishedName(certificate.subject.rdns);
    const extensions: string[] = [];
    let alt: string[] = [];
    for (const extension of requestableExtensions(certificate)) {
      switch (extension.oid) {
        case "2.5.29.17":
          alt = altNames(writer, extension);
          if (alt.length > 0) {
            extensions.push(
              `subjectAltName = ${critical(extension)}@alt_names`,
            );
          }
          break;
        case "2.5.29.15":
          extensions.push(keyUsage(extension) ?? "");
          break;
        case "2.5.29.37":
          extensions.push(extKeyUsage(extension) ?? "");
          break;
        case "2.5.29.19":
          extensions.push(basicConstraints(extension) ?? "");
          break;
      }
    }
    const lines = [
      `# OpenSSL request configuration made by PKI Inspector from ${escapeConfigValue(base)}`,
      `# ${command}`,
      "",
      ...(writer.oids.size > 0 ? ["oid_section = new_oids", ""] : []),
      ...(writer.oids.size > 0
        ? [
            "[new_oids]",
            ...[...writer.oids].map(([oid, name]) => `${name} = ${oid}`),
            "",
          ]
        : []),
      "[req]",
      "prompt = no",
      "utf8 = yes",
      "string_mask = utf8only",
      "distinguished_name = dn",
      ...(extensions.some((entry) => entry !== "")
        ? ["req_extensions = v3_req"]
        : []),
      "",
      "[dn]",
      ...dn,
      "",
      ...(extensions.some((entry) => entry !== "")
        ? ["[v3_req]", ...extensions.filter((entry) => entry !== ""), ""]
        : []),
      ...(alt.length > 0 ? ["[alt_names]", ...alt, ""] : []),
      ...writer.sections.flatMap((section) => [...section, ""]),
    ];
    return {
      ok: true,
      config: lines.join("\n"),
      command,
      fileBase: base,
      notes: [...writer.notes],
    };
  } catch (error) {
    if (error instanceof ControlCharacters) {
      return { ok: false, reason: "control-characters" };
    }
    throw error;
  }
}
