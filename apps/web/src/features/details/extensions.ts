// SPDX-License-Identifier: Apache-2.0
/**
 * Readable lines for every typed extension (S-03-13). Names and values are
 * technical terms and stay English, as OpenSSL prints them; the explanation
 * comes from the OID directory in the user's language.
 */
import {
  oidEntry,
  oidName,
  type ExtensionInfo,
  type GeneralName,
  type KeyUsageBit,
  type ParsedExtension,
} from "@pki-inspector/core";

const keyUsageNames: Readonly<Record<KeyUsageBit, string>> = {
  digitalSignature: "Digital Signature",
  contentCommitment: "Content Commitment",
  keyEncipherment: "Key Encipherment",
  dataEncipherment: "Data Encipherment",
  keyAgreement: "Key Agreement",
  keyCertSign: "Certificate Sign",
  cRLSign: "CRL Sign",
  encipherOnly: "Encipher Only",
  decipherOnly: "Decipher Only",
};

const nameLabel: Readonly<Record<GeneralName["type"], string>> = {
  dns: "DNS",
  ip: "IP",
  email: "E-Mail",
  uri: "URI",
  directory: "DirName",
  "registered-id": "Registered ID",
  "other-name": "otherName",
  other: "other",
};

export function generalName(name: GeneralName): string {
  return `${nameLabel[name.type]}: ${name.value}`;
}

const withOid = (oid: string): string =>
  oidEntry(oid) === undefined ? oid : `${oidName(oid)} (${oid})`;

const hexPairs = (hex: string): string =>
  (hex.match(/../gu) ?? []).join(":").toUpperCase();

function lines(parsed: ParsedExtension): string[] {
  switch (parsed.kind) {
    case "basicConstraints":
      return [
        `CA: ${String(parsed.ca)}`,
        ...(parsed.pathLen === null
          ? []
          : [`Path length: ${String(parsed.pathLen)}`]),
      ];
    case "keyUsage":
      return parsed.usages.map((usage) => keyUsageNames[usage]);
    case "extKeyUsage":
      return parsed.purposes.map(withOid);
    case "subjectAltName":
    case "issuerAltName":
      return parsed.names.map(generalName);
    case "subjectKeyIdentifier":
      return [hexPairs(parsed.keyId)];
    case "authorityKeyIdentifier":
      return [
        ...(parsed.keyId === null ? [] : [`Key ID: ${hexPairs(parsed.keyId)}`]),
        ...parsed.issuer.map((name) => `Issuer: ${generalName(name)}`),
        ...(parsed.serial === null ? [] : [`Serial: ${parsed.serial}`]),
      ];
    case "certificatePolicies":
      return parsed.policies.flatMap((policy) => [
        withOid(policy.oid),
        ...policy.cps.map((cps) => `CPS: ${cps}`),
        ...policy.notices.map((notice) => `User Notice: ${notice}`),
      ]);
    case "policyMappings":
      return parsed.mappings.map(
        (mapping) => `${mapping.issuerDomain} → ${mapping.subjectDomain}`,
      );
    case "policyConstraints":
      return [
        ...(parsed.requireExplicitPolicy === null
          ? []
          : [
              `Require explicit policy: ${String(parsed.requireExplicitPolicy)}`,
            ]),
        ...(parsed.inhibitPolicyMapping === null
          ? []
          : [`Inhibit policy mapping: ${String(parsed.inhibitPolicyMapping)}`]),
      ];
    case "inhibitAnyPolicy":
      return [`Skip certificates: ${String(parsed.skipCerts)}`];
    case "nameConstraints":
      return [
        ...parsed.permitted.map((name) => `Permitted: ${generalName(name)}`),
        ...parsed.excluded.map((name) => `Excluded: ${generalName(name)}`),
      ];
    case "crlDistributionPoints":
    case "freshestCrl":
      return parsed.points.flatMap((point) => [
        ...point.fullName.map(generalName),
        ...(point.relativeName === undefined
          ? []
          : [`Relative name: ${point.relativeName}`]),
        ...(point.reasons === undefined
          ? []
          : [`Reasons: ${point.reasons.join(", ")}`]),
        ...point.crlIssuer.map((name) => `CRL issuer: ${generalName(name)}`),
      ]);
    case "authorityInfoAccess":
    case "subjectInfoAccess":
      return parsed.descriptions.map(
        (description) =>
          `${oidName(description.method)}: ${description.location.value}`,
      );
    case "subjectDirectoryAttributes":
      return parsed.attributes.map(withOid);
    case "sctList":
      return parsed.timestamps.map(
        (sct) =>
          `${sct.timestamp.replace("T", " ").replace(/\.\d+Z$|Z$/u, " UTC")}, log ${sct.logId.slice(0, 16)}…`,
      );
    case "precertPoison":
      return ["Precertificate"];
  }
}

export interface ExtensionView {
  readonly oid: string;
  readonly name: string;
  readonly critical: boolean;
  /** Readable values; null when unreadable or unknown. */
  readonly values: readonly string[] | null;
  /** Raw value as hex pairs for extensions without an interpretation. */
  readonly raw?: string;
  readonly unreadable: boolean;
  readonly unknownCritical: boolean;
}

export function extensionView(extension: ExtensionInfo): ExtensionView {
  const known = oidEntry(extension.oid)?.group === "extension";
  const base = {
    oid: extension.oid,
    name: oidName(extension.oid),
    critical: extension.critical,
    unreadable: extension.error !== undefined,
    unknownCritical: extension.critical && !known,
  };
  if (extension.parsed !== null) {
    return { ...base, values: lines(extension.parsed) };
  }
  const hex = Array.from(extension.der, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return {
    ...base,
    values: null,
    ...(extension.error === undefined ? { raw: hex } : {}),
  };
}
