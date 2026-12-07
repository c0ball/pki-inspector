// SPDX-License-Identifier: Apache-2.0
/**
 * Extensions (RFC 5280, 4.2; RFC 6962, 3.3 for SCTs). Each known extension
 * is read on its own: if one fails, the object stays readable and the
 * extension carries the reason (S-03-11, INPUT.EXTENSION_UNREADABLE).
 */
import {
  DerError,
  type DerNode,
  UNIVERSAL,
  content,
  isUniversal,
  readNode,
} from "../detect/der.ts";
import type {
  AccessDescription,
  DistributionPoint,
  ExtensionInfo,
  KeyUsageBit,
  ParsedExtension,
  SignedCertificateTimestamp,
} from "../model/objects.ts";
import {
  ParseError,
  bitString,
  boolean,
  directoryString,
  expect,
  implicitInteger,
  isDer,
  octetString,
  oid,
  sequence,
  smallInteger,
  toHex,
  hasTag,
} from "./fields.ts";
import {
  displayName,
  parseGeneralName,
  parseGeneralNames,
  parseRdn,
} from "./name.ts";

const keyUsageBits: readonly KeyUsageBit[] = [
  "digitalSignature",
  "contentCommitment",
  "keyEncipherment",
  "dataEncipherment",
  "keyAgreement",
  "keyCertSign",
  "cRLSign",
  "encipherOnly",
  "decipherOnly",
];

const reasonBits = [
  "unused",
  "keyCompromise",
  "cACompromise",
  "affiliationChanged",
  "superseded",
  "cessationOfOperation",
  "certificateHold",
  "privilegeWithdrawn",
  "aACompromise",
];

function namedBits(bits: Uint8Array, names: readonly string[]): string[] {
  const out: string[] = [];
  names.forEach((name, index) => {
    const byte = bits[Math.floor(index / 8)] ?? 0;
    if ((byte >> (7 - (index % 8))) & 1) {
      out.push(name);
    }
  });
  return out;
}

function optionalInteger(
  bytes: Uint8Array,
  node: DerNode | undefined,
  what: string,
): number | null {
  if (node === undefined) {
    return null;
  }
  // Implicitly tagged INTEGER: re-read its content as unsigned.
  const data = content(bytes, node);
  expect(
    data.length > 0 && data.length <= 4 && ((data[0] ?? 0) & 0x80) === 0,
    what,
  );
  let value = 0;
  for (const byte of data) {
    value = value * 256 + byte;
  }
  return value;
}

function distributionPoints(
  bytes: Uint8Array,
  root: DerNode,
): DistributionPoint[] {
  return sequence(root, "CRLDistributionPoints").map((point) => {
    const fields = sequence(point, "DistributionPoint");
    let fullName: DistributionPoint["fullName"] = [];
    let relativeName: string | undefined;
    let reasons: string[] | undefined;
    let crlIssuer: DistributionPoint["crlIssuer"] = [];
    for (const field of fields) {
      if (hasTag(field, 0)) {
        const name = field.children[0];
        if (name === undefined) {
          continue;
        }
        if (hasTag(name, 0)) {
          fullName = name.children.map((child) =>
            parseGeneralName(bytes, child),
          );
        } else if (hasTag(name, 1)) {
          relativeName = displayName([
            parseRdn(bytes, name, "nameRelativeToCRLIssuer", true),
          ]);
        }
      } else if (hasTag(field, 1)) {
        const data = content(bytes, field);
        reasons = namedBits(data.subarray(1), reasonBits);
      } else if (hasTag(field, 2)) {
        crlIssuer = field.children.map((child) =>
          parseGeneralName(bytes, child),
        );
      }
    }
    return {
      fullName,
      ...(relativeName === undefined ? {} : { relativeName }),
      ...(reasons === undefined ? {} : { reasons }),
      crlIssuer,
    };
  });
}

function accessDescriptions(
  bytes: Uint8Array,
  root: DerNode,
): AccessDescription[] {
  return sequence(root, "AccessDescriptions").map((description) => {
    const [method, location] = sequence(description, "AccessDescription");
    expect(location !== undefined, "AccessDescription: location");
    return {
      method: oid(bytes, method, "AccessDescription: method"),
      location: parseGeneralName(bytes, location),
    };
  });
}

function readUint(data: Uint8Array, offset: number, length: number): number {
  let value = 0;
  for (let index = 0; index < length; index += 1) {
    const byte = data[offset + index];
    expect(byte !== undefined, "SCT: truncated");
    value = value * 256 + byte;
  }
  return value;
}

/** TLS-encoded SignedCertificateTimestampList (RFC 6962, 3.3). */
function sctList(data: Uint8Array): SignedCertificateTimestamp[] {
  const total = readUint(data, 0, 2);
  expect(total + 2 === data.length, "SCT list: length");
  const out: SignedCertificateTimestamp[] = [];
  let position = 2;
  while (position < data.length) {
    const length = readUint(data, position, 2);
    const start = position + 2;
    expect(start + length <= data.length && length >= 43, "SCT: length");
    const version = readUint(data, start, 1);
    const logId = toHex(data.subarray(start + 1, start + 33));
    const high = readUint(data, start + 33, 4);
    const low = readUint(data, start + 37, 4);
    out.push({
      version,
      logId,
      timestamp: new Date(high * 2 ** 32 + low).toISOString(),
    });
    position = start + length;
  }
  return out;
}

function parseValue(
  extensionOid: string,
  bytes: Uint8Array,
  root: DerNode,
): ParsedExtension | null {
  switch (extensionOid) {
    case "2.5.29.19": {
      const fields = sequence(root, "BasicConstraints");
      let ca = false;
      let pathLen: number | null = null;
      for (const field of fields) {
        if (isUniversal(field, UNIVERSAL.BOOLEAN)) {
          ca = boolean(bytes, field, "BasicConstraints: cA");
        } else {
          pathLen = smallInteger(
            bytes,
            field,
            "BasicConstraints: pathLenConstraint",
          );
        }
      }
      return { kind: "basicConstraints", ca, pathLen };
    }
    case "2.5.29.15": {
      const { bits } = bitString(bytes, root, "KeyUsage");
      return {
        kind: "keyUsage",
        usages: namedBits(bits, keyUsageBits) as KeyUsageBit[],
      };
    }
    case "2.5.29.37":
      return {
        kind: "extKeyUsage",
        purposes: sequence(root, "ExtKeyUsageSyntax").map((node) =>
          oid(bytes, node, "KeyPurposeId"),
        ),
      };
    case "2.5.29.17":
      return {
        kind: "subjectAltName",
        names: parseGeneralNames(bytes, root, "SubjectAltName"),
      };
    case "2.5.29.18":
      return {
        kind: "issuerAltName",
        names: parseGeneralNames(bytes, root, "IssuerAltName"),
      };
    case "2.5.29.14":
      return {
        kind: "subjectKeyIdentifier",
        keyId: toHex(octetString(bytes, root, "SubjectKeyIdentifier")),
      };
    case "2.5.29.35": {
      let keyId: string | null = null;
      let issuer: ReturnType<typeof parseGeneralNames> = [];
      let serial: string | null = null;
      for (const field of sequence(root, "AuthorityKeyIdentifier")) {
        if (hasTag(field, 0)) {
          keyId = toHex(content(bytes, field));
        } else if (hasTag(field, 1)) {
          issuer = field.children.map((child) =>
            parseGeneralName(bytes, child),
          );
        } else if (hasTag(field, 2)) {
          serial = implicitInteger(
            bytes,
            field,
            "AuthorityKeyIdentifier: serial",
          ).hex;
        }
      }
      return { kind: "authorityKeyIdentifier", keyId, issuer, serial };
    }
    case "2.5.29.32":
      return {
        kind: "certificatePolicies",
        policies: sequence(root, "CertificatePolicies").map((policy) => {
          const [policyOid, qualifiers] = sequence(policy, "PolicyInformation");
          const cps: string[] = [];
          const notices: string[] = [];
          for (const qualifier of qualifiers === undefined
            ? []
            : sequence(qualifiers, "PolicyQualifiers")) {
            const [qualifierOid, value] = sequence(
              qualifier,
              "PolicyQualifierInfo",
            );
            const kind = oid(bytes, qualifierOid, "PolicyQualifierId");
            if (kind === "1.3.6.1.5.5.7.2.1" && value !== undefined) {
              cps.push(directoryString(bytes, value)?.value ?? "");
            } else if (kind === "1.3.6.1.5.5.7.2.2" && value !== undefined) {
              const text = value.children.find(
                (child) => directoryString(bytes, child) !== null,
              );
              if (text !== undefined) {
                notices.push(directoryString(bytes, text)?.value ?? "");
              }
            }
          }
          return { oid: oid(bytes, policyOid, "CertPolicyId"), cps, notices };
        }),
      };
    case "2.5.29.33":
      return {
        kind: "policyMappings",
        mappings: sequence(root, "PolicyMappings").map((mapping) => {
          const [issuerDomain, subjectDomain] = sequence(
            mapping,
            "PolicyMapping",
          );
          return {
            issuerDomain: oid(bytes, issuerDomain, "issuerDomainPolicy"),
            subjectDomain: oid(bytes, subjectDomain, "subjectDomainPolicy"),
          };
        }),
      };
    case "2.5.29.36": {
      const fields = sequence(root, "PolicyConstraints");
      return {
        kind: "policyConstraints",
        requireExplicitPolicy: optionalInteger(
          bytes,
          fields.find((field) => hasTag(field, 0)),
          "requireExplicitPolicy",
        ),
        inhibitPolicyMapping: optionalInteger(
          bytes,
          fields.find((field) => hasTag(field, 1)),
          "inhibitPolicyMapping",
        ),
      };
    }
    case "2.5.29.54":
      return {
        kind: "inhibitAnyPolicy",
        skipCerts: smallInteger(bytes, root, "InhibitAnyPolicy"),
      };
    case "2.5.29.30": {
      const fields = sequence(root, "NameConstraints");
      const subtrees = (tag: number) =>
        (fields.find((field) => hasTag(field, tag))?.children ?? []).map(
          (subtree) => {
            const [base] = sequence(subtree, "GeneralSubtree");
            expect(base !== undefined, "GeneralSubtree: base");
            return parseGeneralName(bytes, base, true);
          },
        );
      return {
        kind: "nameConstraints",
        permitted: subtrees(0),
        excluded: subtrees(1),
      };
    }
    case "2.5.29.31":
      return {
        kind: "crlDistributionPoints",
        points: distributionPoints(bytes, root),
      };
    case "2.5.29.46":
      return { kind: "freshestCrl", points: distributionPoints(bytes, root) };
    case "1.3.6.1.5.5.7.1.1":
      return {
        kind: "authorityInfoAccess",
        descriptions: accessDescriptions(bytes, root),
      };
    case "1.3.6.1.5.5.7.1.11":
      return {
        kind: "subjectInfoAccess",
        descriptions: accessDescriptions(bytes, root),
      };
    case "2.5.29.9":
      return {
        kind: "subjectDirectoryAttributes",
        attributes: sequence(root, "SubjectDirectoryAttributes").map(
          (attribute) =>
            oid(bytes, sequence(attribute, "Attribute")[0], "Attribute: type"),
        ),
      };
    case "1.3.6.1.4.1.11129.2.4.2":
      return {
        kind: "sctList",
        timestamps: sctList(
          octetString(bytes, root, "SignedCertificateTimestampList"),
        ),
      };
    case "1.3.6.1.4.1.11129.2.4.3":
      expect(isUniversal(root, UNIVERSAL.NULL), "Precertificate poison");
      return { kind: "precertPoison" };
    default:
      return null;
  }
}

const knownExtensions = new Set([
  "2.5.29.19",
  "2.5.29.15",
  "2.5.29.37",
  "2.5.29.17",
  "2.5.29.18",
  "2.5.29.14",
  "2.5.29.35",
  "2.5.29.32",
  "2.5.29.33",
  "2.5.29.36",
  "2.5.29.54",
  "2.5.29.30",
  "2.5.29.31",
  "2.5.29.46",
  "1.3.6.1.5.5.7.1.1",
  "1.3.6.1.5.5.7.1.11",
  "2.5.29.9",
  "1.3.6.1.4.1.11129.2.4.2",
  "1.3.6.1.4.1.11129.2.4.3",
]);

/** Reads one Extension; never throws for a broken extnValue of a known extension. */
export function parseExtension(
  bytes: Uint8Array,
  node: DerNode,
): ExtensionInfo {
  const fields = sequence(node, "Extension");
  const extensionOid = oid(bytes, fields[0], "Extension: extnID");
  let critical = false;
  let valueNode = fields[1];
  if (isUniversal(valueNode, UNIVERSAL.BOOLEAN)) {
    critical = boolean(bytes, valueNode, "Extension: critical");
    valueNode = fields[2];
  }
  const value = octetString(bytes, valueNode, "Extension: extnValue").slice();
  const base = { oid: extensionOid, critical, der: value };
  if (!knownExtensions.has(extensionOid)) {
    return { ...base, parsed: null };
  }
  try {
    const root = readNode(value);
    if (root.end !== value.length || !isDer(value, root)) {
      throw new ParseError(
        "der-invalid",
        "extnValue is not a single DER value",
      );
    }
    return { ...base, parsed: parseValue(extensionOid, value, root) };
  } catch (error) {
    if (error instanceof DerError) {
      return { ...base, parsed: null, error: "der-invalid" };
    }
    if (error instanceof ParseError) {
      return { ...base, parsed: null, error: error.reason };
    }
    throw error;
  }
}
