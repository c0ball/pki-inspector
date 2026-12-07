// SPDX-License-Identifier: Apache-2.0
/**
 * Mockup data (S-01b-11): a Vault response after a CA rotation. Invented but
 * plausible; no real system. The leaf was signed by Issuing CA 2, yet Vault
 * still names Issuing CA 1 as `issuing_ca`; the root is not in the bundle.
 * Hex values are random.
 */
import type { CertificateObject, Severity } from "@pki-inspector/core";
import type { Role } from "../../src/components/icons/RoleIcon.tsx";
import type { StatusState } from "../../src/components/status/status.ts";

/** Check time of the scenario (E11): fixed, so screenshots never drift. */
export const checkTime = "2026-12-07T10:00:00Z";

type Localized = Readonly<Record<"en" | "de", string>>;

export interface MockName {
  readonly rdns: readonly (readonly [string, string])[];
}

export interface MockCertificate extends Pick<
  CertificateObject,
  "serial" | "validity" | "fingerprints"
> {
  readonly id: string;
  readonly role: Role;
  readonly commonName: string;
  readonly subject: MockName;
  readonly issuer: MockName;
  readonly algorithm: string;
  readonly ski: string;
  readonly aki: string;
  readonly sans: readonly {
    readonly type: "dns" | "ip";
    readonly value: string;
  }[];
  readonly status: StatusState;
  readonly inPath: boolean;
}

const exampleCorp = (cn: string): MockName => ({
  rdns: [
    ["CN", cn],
    ["O", "Example Corp"],
    ["C", "DE"],
  ],
});

export const leaf: MockCertificate = {
  id: "leaf",
  role: "leaf",
  commonName: "api.example.com",
  subject: {
    rdns: [
      ["CN", "api.example.com"],
      ["O", "Example Corp"],
      ["L", "Berlin"],
      ["C", "DE"],
    ],
  },
  issuer: exampleCorp("Example Corp Issuing CA 2"),
  algorithm: "ECDSA P-256",
  serial: {
    hex: "244F3A4855E87D3D93FD1FE7E54F382A",
    decimal: "48263581410853223687798245641440671786",
  },
  validity: {
    notBefore: "2026-09-20T09:14:00Z",
    notAfter: "2026-12-19T09:14:00Z",
  },
  fingerprints: {
    sha256: "AEE2FDD604A46FCD5DF04E00A0EE6B559A9BC023EF252F48B655825857BDB300",
    sha1: "1D4075883F2020D187886CB7A1DDD7811F8947A7",
  },
  ski: "7F5201A36498EA289E4CDF46668DE0E2CE29DFEE",
  aki: "376361BAC2E7C512A7C98F5011A4570E475279A8",
  sans: [
    { type: "dns", value: "api.example.com" },
    { type: "dns", value: "api-internal.example.com" },
    { type: "ip", value: "10.20.0.15" },
  ],
  status: "expiring",
  inPath: true,
};

export const issuingCa2: MockCertificate = {
  id: "ca2",
  role: "intermediate",
  commonName: "Example Corp Issuing CA 2",
  subject: exampleCorp("Example Corp Issuing CA 2"),
  issuer: exampleCorp("Example Corp Root CA R1"),
  algorithm: "ECDSA P-384",
  serial: {
    hex: "E8D755824AE5EF7D5314C315BDC6445C",
    decimal: "309498973174342773397057541901264503900",
  },
  validity: {
    notBefore: "2026-03-14T00:00:00Z",
    notAfter: "2031-03-14T00:00:00Z",
  },
  fingerprints: {
    sha256: "94E6F7DE2AD35EDB37BCE13705488AC64ED3564231B85339043D48CA30BC88F0",
    sha1: "CE51247C2063F9D59F842195F650FB7F2D98F7E7",
  },
  ski: "376361BAC2E7C512A7C98F5011A4570E475279A8",
  aki: "5A2D562216AF3E9981B0E5A5F151590BE6CEA36B",
  sans: [],
  status: "ok",
  inPath: true,
};

export const issuingCa1: MockCertificate = {
  id: "ca1",
  role: "intermediate",
  commonName: "Example Corp Issuing CA 1",
  subject: exampleCorp("Example Corp Issuing CA 1"),
  issuer: exampleCorp("Example Corp Root CA R1"),
  algorithm: "RSA 3072",
  serial: {
    hex: "4E3DDA09CE225AF70000647A10856005",
    decimal: "104000936121736566334762106319624560645",
  },
  validity: {
    notBefore: "2022-01-10T00:00:00Z",
    notAfter: "2027-01-10T00:00:00Z",
  },
  fingerprints: {
    sha256: "F1CE3BBE541879B70904029FD8A2FD9024A29F91E0590ED110BA7C04B1415E3C",
    sha1: "83F71E4106B1573F1865AC691A34958F8C4EED4A",
  },
  ski: "BA28665A383BE24BA2B0AB9191BE8B913A50FF54",
  aki: "5A2D562216AF3E9981B0E5A5F151590BE6CEA36B",
  sans: [],
  status: "info",
  inPath: false,
};

export const placeholderRoot = {
  commonName: "Example Corp Root CA R1",
  aki: "5A2D562216AF3E9981B0E5A5F151590BE6CEA36B",
  aia: "http://pki.example.com/root-r1.crt",
};

export const input = {
  name: "vault-issue.json",
  command: "vault write pki_int/issue/web-server common_name=api.example.com",
};

export type FindingSeverity = Severity;

export interface MockFinding {
  readonly id: string;
  readonly code: string;
  readonly severity: Severity;
  readonly title: Localized;
  readonly subject: string;
  readonly what: Localized;
  readonly why: Localized;
  readonly fix: Localized;
  readonly source?: string;
}

export const findings: readonly MockFinding[] = [
  {
    id: "f1",
    code: "VAULT.ISSUING_CA_NOT_ISSUER",
    severity: "error",
    title: {
      en: "issuing_ca did not issue the certificate",
      de: "issuing_ca hat das Zertifikat nicht ausgestellt",
    },
    subject: "vault-issue.json → api.example.com",
    what: {
      en: "Vault names Example Corp Issuing CA 1 as issuing_ca, but api.example.com was signed by Example Corp Issuing CA 2.",
      de: "Vault nennt Example Corp Issuing CA 1 als issuing_ca. Signiert hat api.example.com aber Example Corp Issuing CA 2.",
    },
    why: {
      en: "Clients that build the chain from issuing_ca get a chain that does not verify.",
      de: "Clients, die die Chain aus issuing_ca bauen, erhalten eine Chain, die sich nicht prüfen lässt.",
    },
    fix: {
      en: "Use ca_chain instead, or set the role’s issuer to the new CA after the rotation.",
      de: "Stattdessen ca_chain verwenden oder nach der Rotation den Issuer der Rolle auf die neue CA setzen.",
    },
  },
  {
    id: "f2",
    code: "VALIDITY.EXPIRES_SOON",
    severity: "warning",
    title: {
      en: "Certificate expires in 12 days",
      de: "Zertifikat läuft in 12 Tagen ab",
    },
    subject: "api.example.com",
    what: { en: "", de: "" },
    why: { en: "", de: "" },
    fix: { en: "", de: "" },
  },
  {
    id: "f3",
    code: "CHAIN.ISSUER_MISSING",
    severity: "warning",
    title: { en: "Issuer not in inventory", de: "Aussteller nicht im Bestand" },
    subject: "Example Corp Issuing CA 2 → Example Corp Root CA R1",
    what: { en: "", de: "" },
    why: { en: "", de: "" },
    fix: { en: "", de: "" },
    source: "RFC 5280, 4.2.2.1",
  },
  {
    id: "f4",
    code: "INPUT.PRIVATE_KEY",
    severity: "warning",
    title: {
      en: "Input contains a private key",
      de: "Eingabe enthält einen Private Key",
    },
    subject: "vault-issue.json",
    what: { en: "", de: "" },
    why: { en: "", de: "" },
    fix: { en: "", de: "" },
  },
  {
    id: "f5",
    code: "CHAIN.UNRELATED_IN_BUNDLE",
    severity: "info",
    title: {
      en: "Certificate is not part of any path",
      de: "Zertifikat gehört zu keinem Pfad",
    },
    subject: "Example Corp Issuing CA 1",
    what: { en: "", de: "" },
    why: { en: "", de: "" },
    fix: { en: "", de: "" },
  },
];
