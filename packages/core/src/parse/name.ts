// SPDX-License-Identifier: Apache-2.0
/**
 * Distinguished names (RFC 5280, 4.1.2.4) and general names (4.2.1.6).
 * Values keep their string type; the display form follows RFC 4514 with the
 * most specific RDN first (S-03-15).
 */
import {
  type DerNode,
  UNIVERSAL,
  content,
  decodeOid,
  encoding,
} from "../detect/der.ts";
import type {
  GeneralName,
  NameInfo,
  RelativeDistinguishedNameValue,
} from "../model/objects.ts";
import { oidEntry, oidName } from "../oid/oids.ts";
import {
  ascii,
  directoryString,
  expect,
  need,
  oid,
  sequence,
  toHex,
} from "./fields.ts";

function escapeValue(value: string): string {
  let out = value.replace(/[\\,+"<>;=]/g, (char) => `\\${char}`);
  if (out.startsWith(" ") || out.startsWith("#")) {
    out = `\\${out}`;
  }
  if (out.endsWith(" ") && out.length > 1) {
    out = `${out.slice(0, -1)}\\ `;
  }
  return out;
}

/**
 * RFC 4514 form of RDNs given in encoding order. Values inside a
 * multi-valued RDN are reversed as well, as OpenSSL prints them with
 * `-nameopt RFC2253`, so both outputs can be compared.
 */
export function displayName(
  rdns: readonly (readonly RelativeDistinguishedNameValue[])[],
): string {
  return [...rdns]
    .reverse()
    .map((rdn) =>
      [...rdn]
        .reverse()
        .map((value) =>
          // A dotted type shows its value as encoding (RFC 4514, 2.4).
          value.shortName === undefined && value.encoded !== undefined
            ? `${value.type}=#${value.encoded}`
            : `${value.shortName ?? value.type}=${value.stringType === "other" ? value.value : escapeValue(value.value)}`,
        )
        .join("+"),
    )
    .join(",");
}

/** One RDN: the attributes of a SET, or of an implicitly tagged one. */
export function parseRdn(
  bytes: Uint8Array,
  rdnNode: DerNode | undefined,
  what: string,
  implicit = false,
): RelativeDistinguishedNameValue[] {
  const values = implicit
    ? (rdnNode?.children ?? [])
    : sequence(rdnNode, `${what}: RDN`, UNIVERSAL.SET);
  expect(values.length > 0, `${what}: empty RDN`);
  return values.map((attribute): RelativeDistinguishedNameValue => {
    const [typeNode, valueNode] = sequence(attribute, `${what}: attribute`);
    const type = oid(bytes, typeNode, `${what}: attribute type`);
    expect(valueNode !== undefined, `${what}: attribute value`);
    const text = directoryString(bytes, valueNode);
    const short = oidEntry(type)?.short;
    return {
      type,
      ...(short === undefined
        ? { encoded: toHex(encoding(bytes, valueNode)).toUpperCase() }
        : { shortName: short }),
      value: text?.value ?? `#${toHex(encoding(bytes, valueNode))}`,
      stringType: text?.stringType ?? "other",
    };
  });
}

/** Value in the comparison form of S-04-3. */
export function normalizeValue(value: RelativeDistinguishedNameValue): string {
  if (value.stringType === "other") {
    return value.value;
  }
  return value.value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\s+/gu, " ")
    .trim();
}

/** Comparison form of a name (S-04-3, RFC 5280, 7.1). */
export function normalizeName(
  rdns: readonly (readonly RelativeDistinguishedNameValue[])[],
): string {
  return rdns
    .map((rdn) =>
      rdn
        .map(
          (value) =>
            `${value.type}=${encodeURIComponent(normalizeValue(value))}`,
        )
        .sort()
        .join("+"),
    )
    .join(",");
}

export function parseName(
  bytes: Uint8Array,
  node: DerNode | undefined,
  what: string,
): NameInfo {
  const rdns = sequence(node, what).map((rdnNode) =>
    parseRdn(bytes, rdnNode, what),
  );
  return {
    der: encoding(bytes, need(node, what)).slice(),
    display: displayName(rdns),
    normalized: normalizeName(rdns),
    rdns,
  };
}

function ipAddress(data: Uint8Array, withMask: boolean): string {
  const half = withMask ? data.length / 2 : data.length;
  const address = data.subarray(0, half);
  const mask = withMask ? data.subarray(half) : null;
  let text: string;
  if (address.length === 4) {
    text = Array.from(address).join(".");
  } else if (address.length === 16) {
    const groups: string[] = [];
    for (let index = 0; index < 16; index += 2) {
      groups.push(
        (((address[index] ?? 0) << 8) | (address[index + 1] ?? 0)).toString(16),
      );
    }
    text = groups.join(":").replace(/(^|:)0(:0)+(:|$)/, "::");
  } else {
    return `#${toHex(data)}`;
  }
  if (mask === null) {
    return text;
  }
  let prefix = 0;
  for (const byte of mask) {
    for (let bit = 7; bit >= 0; bit -= 1) {
      if ((byte >> bit) & 1) {
        prefix += 1;
      }
    }
  }
  return `${text}/${String(prefix)}`;
}

/**
 * One GeneralName. `inConstraints` reads iPAddress with its mask (name
 * constraints, RFC 5280, 4.2.1.10).
 */
export function parseGeneralName(
  bytes: Uint8Array,
  node: DerNode,
  inConstraints = false,
): GeneralName {
  expect(node.tagClass === "context", "GeneralName: tag");
  switch (node.tagNumber) {
    case 0: {
      const [typeNode, valueNode] = node.children;
      const type = oid(bytes, typeNode, "otherName: type");
      const inner = valueNode?.children[0];
      const text = inner === undefined ? null : directoryString(bytes, inner);
      return {
        type: "other-name",
        value: `${oidName(type)}: ${text?.value ?? `#${toHex(valueNode === undefined ? new Uint8Array() : content(bytes, valueNode))}`}`,
      };
    }
    case 1:
      expect(!node.constructed, "rfc822Name");
      return { type: "email", value: ascii(bytes, node) };
    case 2:
      expect(!node.constructed, "dNSName");
      return { type: "dns", value: ascii(bytes, node) };
    case 4: {
      expect(node.constructed && node.children.length === 1, "directoryName");
      return {
        type: "directory",
        value: parseName(bytes, node.children[0], "directoryName").display,
      };
    }
    case 6:
      expect(!node.constructed, "uniformResourceIdentifier");
      return { type: "uri", value: ascii(bytes, node) };
    case 7:
      expect(!node.constructed, "iPAddress");
      return {
        type: "ip",
        value: ipAddress(content(bytes, node), inConstraints),
      };
    case 8: {
      expect(!node.constructed, "registeredID");
      const registered = decodeOid(content(bytes, node));
      expect(registered !== null, "registeredID");
      return { type: "registered-id", value: oidName(registered) };
    }
    default:
      return {
        type: "other",
        value: `[${String(node.tagNumber)}] #${toHex(content(bytes, node))}`,
      };
  }
}

export function parseGeneralNames(
  bytes: Uint8Array,
  node: DerNode | undefined,
  what: string,
): GeneralName[] {
  return sequence(node, what).map((child) => parseGeneralName(bytes, child));
}
