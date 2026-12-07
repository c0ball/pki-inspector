// SPDX-License-Identifier: Apache-2.0
/**
 * Directory of the object identifiers the MVP names (S-03-10). Names are the
 * technical English terms, the same in every language; explanations live in
 * texts.en.ts and texts.de.ts. Unknown OIDs are shown as their dotted form.
 */

export type OidGroup =
  | "signature"
  | "public-key"
  | "curve"
  | "hash"
  | "extension"
  | "eku"
  | "attribute"
  | "csr-attribute"
  | "policy"
  | "access-method"
  | "other-name";

export interface OidEntry {
  readonly name: string;
  readonly group: OidGroup;
  /** Short form in distinguished names (CN, O …). */
  readonly short?: string;
  /** False for algorithms the MVP recognises but cannot verify (S-03-10). */
  readonly verifiable?: boolean;
}

const entries: readonly (readonly [string, OidEntry])[] = [
  // Signature algorithms
  [
    "1.2.840.113549.1.1.5",
    { name: "sha1WithRSAEncryption", group: "signature" },
  ],
  [
    "1.2.840.113549.1.1.11",
    { name: "sha256WithRSAEncryption", group: "signature" },
  ],
  [
    "1.2.840.113549.1.1.12",
    { name: "sha384WithRSAEncryption", group: "signature" },
  ],
  [
    "1.2.840.113549.1.1.13",
    { name: "sha512WithRSAEncryption", group: "signature" },
  ],
  ["1.2.840.113549.1.1.10", { name: "RSASSA-PSS", group: "signature" }],
  ["1.2.840.10045.4.1", { name: "ecdsa-with-SHA1", group: "signature" }],
  ["1.2.840.10045.4.3.2", { name: "ecdsa-with-SHA256", group: "signature" }],
  ["1.2.840.10045.4.3.3", { name: "ecdsa-with-SHA384", group: "signature" }],
  ["1.2.840.10045.4.3.4", { name: "ecdsa-with-SHA512", group: "signature" }],
  ["1.3.101.112", { name: "Ed25519", group: "signature" }],
  ["1.3.101.113", { name: "Ed448", group: "signature", verifiable: false }],
  [
    "1.2.840.10040.4.3",
    { name: "dsa-with-SHA1", group: "signature", verifiable: false },
  ],
  [
    "2.16.840.1.101.3.4.3.2",
    { name: "dsa-with-SHA256", group: "signature", verifiable: false },
  ],
  [
    "2.16.840.1.101.3.4.3.17",
    { name: "ML-DSA-44", group: "signature", verifiable: false },
  ],
  [
    "2.16.840.1.101.3.4.3.18",
    { name: "ML-DSA-65", group: "signature", verifiable: false },
  ],
  [
    "2.16.840.1.101.3.4.3.19",
    { name: "ML-DSA-87", group: "signature", verifiable: false },
  ],
  // Public key algorithms
  ["1.2.840.113549.1.1.1", { name: "rsaEncryption", group: "public-key" }],
  ["1.2.840.10045.2.1", { name: "id-ecPublicKey", group: "public-key" }],
  [
    "1.2.840.10040.4.1",
    { name: "id-dsa", group: "public-key", verifiable: false },
  ],
  // Curves
  ["1.2.840.10045.3.1.7", { name: "P-256", group: "curve" }],
  ["1.3.132.0.34", { name: "P-384", group: "curve" }],
  ["1.3.132.0.35", { name: "P-521", group: "curve" }],
  ["1.3.132.0.10", { name: "secp256k1", group: "curve", verifiable: false }],
  [
    "1.3.36.3.3.2.8.1.1.7",
    { name: "brainpoolP256r1", group: "curve", verifiable: false },
  ],
  [
    "1.3.36.3.3.2.8.1.1.11",
    { name: "brainpoolP384r1", group: "curve", verifiable: false },
  ],
  [
    "1.3.36.3.3.2.8.1.1.13",
    { name: "brainpoolP512r1", group: "curve", verifiable: false },
  ],
  // Hashes
  ["1.3.14.3.2.26", { name: "SHA-1", group: "hash" }],
  ["2.16.840.1.101.3.4.2.1", { name: "SHA-256", group: "hash" }],
  ["2.16.840.1.101.3.4.2.2", { name: "SHA-384", group: "hash" }],
  ["2.16.840.1.101.3.4.2.3", { name: "SHA-512", group: "hash" }],
  ["1.2.840.113549.1.1.8", { name: "MGF1", group: "hash" }],
  // Extensions (RFC 5280, 4.2, and RFC 6962)
  ["2.5.29.35", { name: "Authority Key Identifier", group: "extension" }],
  ["2.5.29.14", { name: "Subject Key Identifier", group: "extension" }],
  ["2.5.29.15", { name: "Key Usage", group: "extension" }],
  ["2.5.29.32", { name: "Certificate Policies", group: "extension" }],
  ["2.5.29.33", { name: "Policy Mappings", group: "extension" }],
  ["2.5.29.17", { name: "Subject Alternative Name", group: "extension" }],
  ["2.5.29.18", { name: "Issuer Alternative Name", group: "extension" }],
  ["2.5.29.9", { name: "Subject Directory Attributes", group: "extension" }],
  ["2.5.29.19", { name: "Basic Constraints", group: "extension" }],
  ["2.5.29.30", { name: "Name Constraints", group: "extension" }],
  ["2.5.29.36", { name: "Policy Constraints", group: "extension" }],
  ["2.5.29.37", { name: "Extended Key Usage", group: "extension" }],
  ["2.5.29.31", { name: "CRL Distribution Points", group: "extension" }],
  ["2.5.29.54", { name: "Inhibit anyPolicy", group: "extension" }],
  ["2.5.29.46", { name: "Freshest CRL", group: "extension" }],
  [
    "1.3.6.1.5.5.7.1.1",
    { name: "Authority Information Access", group: "extension" },
  ],
  [
    "1.3.6.1.5.5.7.1.11",
    { name: "Subject Information Access", group: "extension" },
  ],
  [
    "1.3.6.1.4.1.11129.2.4.2",
    { name: "Signed Certificate Timestamps", group: "extension" },
  ],
  [
    "1.3.6.1.4.1.11129.2.4.3",
    { name: "Precertificate Poison", group: "extension" },
  ],
  // Extended key usages
  ["2.5.29.37.0", { name: "anyExtendedKeyUsage", group: "eku" }],
  [
    "1.3.6.1.5.5.7.3.1",
    { name: "TLS Web Server Authentication", group: "eku" },
  ],
  [
    "1.3.6.1.5.5.7.3.2",
    { name: "TLS Web Client Authentication", group: "eku" },
  ],
  ["1.3.6.1.5.5.7.3.3", { name: "Code Signing", group: "eku" }],
  ["1.3.6.1.5.5.7.3.4", { name: "E-mail Protection", group: "eku" }],
  ["1.3.6.1.5.5.7.3.8", { name: "Time Stamping", group: "eku" }],
  ["1.3.6.1.5.5.7.3.9", { name: "OCSP Signing", group: "eku" }],
  ["1.3.6.1.4.1.311.20.2.2", { name: "Smart Card Logon", group: "eku" }],
  ["1.3.6.1.5.2.3.5", { name: "Kerberos PKINIT KDC", group: "eku" }],
  // Name attributes
  ["2.5.4.3", { name: "commonName", group: "attribute", short: "CN" }],
  ["2.5.4.4", { name: "surname", group: "attribute", short: "SN" }],
  [
    "2.5.4.5",
    { name: "serialNumber", group: "attribute", short: "serialNumber" },
  ],
  ["2.5.4.6", { name: "countryName", group: "attribute", short: "C" }],
  ["2.5.4.7", { name: "localityName", group: "attribute", short: "L" }],
  ["2.5.4.8", { name: "stateOrProvinceName", group: "attribute", short: "ST" }],
  ["2.5.4.9", { name: "streetAddress", group: "attribute", short: "street" }],
  ["2.5.4.10", { name: "organizationName", group: "attribute", short: "O" }],
  [
    "2.5.4.11",
    { name: "organizationalUnitName", group: "attribute", short: "OU" },
  ],
  ["2.5.4.12", { name: "title", group: "attribute", short: "title" }],
  [
    "2.5.4.15",
    { name: "businessCategory", group: "attribute", short: "businessCategory" },
  ],
  ["2.5.4.17", { name: "postalCode", group: "attribute", short: "postalCode" }],
  ["2.5.4.42", { name: "givenName", group: "attribute", short: "GN" }],
  ["2.5.4.43", { name: "initials", group: "attribute", short: "initials" }],
  [
    "2.5.4.44",
    {
      name: "generationQualifier",
      group: "attribute",
      short: "generationQualifier",
    },
  ],
  [
    "2.5.4.46",
    { name: "dnQualifier", group: "attribute", short: "dnQualifier" },
  ],
  ["2.5.4.65", { name: "pseudonym", group: "attribute", short: "pseudonym" }],
  [
    "2.5.4.97",
    {
      name: "organizationIdentifier",
      group: "attribute",
      short: "organizationIdentifier",
    },
  ],
  [
    "1.2.840.113549.1.9.1",
    { name: "emailAddress", group: "attribute", short: "emailAddress" },
  ],
  [
    "0.9.2342.19200300.100.1.25",
    { name: "domainComponent", group: "attribute", short: "DC" },
  ],
  [
    "0.9.2342.19200300.100.1.1",
    { name: "userId", group: "attribute", short: "UID" },
  ],
  [
    "1.3.6.1.4.1.311.60.2.1.1",
    {
      name: "jurisdictionLocalityName",
      group: "attribute",
      short: "jurisdictionL",
    },
  ],
  [
    "1.3.6.1.4.1.311.60.2.1.2",
    {
      name: "jurisdictionStateOrProvinceName",
      group: "attribute",
      short: "jurisdictionST",
    },
  ],
  [
    "1.3.6.1.4.1.311.60.2.1.3",
    {
      name: "jurisdictionCountryName",
      group: "attribute",
      short: "jurisdictionC",
    },
  ],
  // CSR attributes (PKCS#9)
  [
    "1.2.840.113549.1.9.7",
    { name: "challengePassword", group: "csr-attribute" },
  ],
  [
    "1.2.840.113549.1.9.2",
    { name: "unstructuredName", group: "csr-attribute" },
  ],
  [
    "1.2.840.113549.1.9.14",
    { name: "extensionRequest", group: "csr-attribute" },
  ],
  [
    "1.3.6.1.4.1.311.2.1.14",
    { name: "msExtensionRequest", group: "csr-attribute" },
  ],
  // Policies
  ["2.5.29.32.0", { name: "anyPolicy", group: "policy" }],
  ["2.23.140.1.2.1", { name: "Domain Validated", group: "policy" }],
  ["2.23.140.1.2.2", { name: "Organization Validated", group: "policy" }],
  ["2.23.140.1.2.3", { name: "Individual Validated", group: "policy" }],
  ["2.23.140.1.1", { name: "Extended Validation", group: "policy" }],
  ["1.3.6.1.5.5.7.2.1", { name: "CPS", group: "policy" }],
  ["1.3.6.1.5.5.7.2.2", { name: "User Notice", group: "policy" }],
  // Access methods
  ["1.3.6.1.5.5.7.48.1", { name: "OCSP", group: "access-method" }],
  ["1.3.6.1.5.5.7.48.2", { name: "CA Issuers", group: "access-method" }],
  ["1.3.6.1.5.5.7.48.5", { name: "CA Repository", group: "access-method" }],
  // otherName types
  [
    "1.3.6.1.4.1.311.20.2.3",
    { name: "User Principal Name", group: "other-name" },
  ],
];

const directory: ReadonlyMap<string, OidEntry> = new Map(entries);

/** The entry of a known OID, or undefined. */
export function oidEntry(oid: string): OidEntry | undefined {
  return directory.get(oid);
}

/** Name of a known OID, or the dotted form. */
export function oidName(oid: string): string {
  return directory.get(oid)?.name ?? oid;
}

/** Every known OID; for tests and for the explanations' completeness check. */
export function knownOids(): readonly string[] {
  return [...directory.keys()];
}
