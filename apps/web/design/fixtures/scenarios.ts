// SPDX-License-Identifier: Apache-2.0
/**
 * Mockup data for the main views (S-01b-11, S-01b-19). Invented but
 * plausible; no real systems. Hex values come from a seeded generator, so
 * screenshots stay stable.
 */
import type { MockCertificate, MockFinding, MockName } from "./types.ts";

export const checkTime = "2026-12-07T10:00:00Z";

/** Deterministic pseudo-random hex (FNV-1a + xorshift); not a real digest. */
export function fakeHex(seed: string, bytes: number): string {
  let state = 0x811c9dc5;
  for (const char of seed) {
    state = Math.imul(state ^ (char.codePointAt(0) ?? 0), 0x01000193) >>> 0;
  }
  let out = "";
  for (let i = 0; i < bytes; i += 1) {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    out += (state & 0xff).toString(16).padStart(2, "0");
  }
  return out.toUpperCase();
}

function ids(seed: string) {
  const serial = fakeHex(`${seed}/serial`, 16);
  return {
    serial: { hex: serial, decimal: BigInt(`0x${serial}`).toString(10) },
    fingerprints: {
      sha256: fakeHex(`${seed}/sha256`, 32),
      sha1: fakeHex(`${seed}/sha1`, 20),
    },
    ski: fakeHex(`${seed}/ski`, 20),
  };
}

const trust = (cn: string): MockName => ({
  rdns: [
    ["CN", cn],
    ["O", "Example Trust Services"],
    ["C", "NL"],
  ],
});

/* ------------------------------------------------- cross-signed root (S5) */

const rootX2Ski = fakeHex("rootX2/ski", 20);
const legacySki = fakeHex("legacy/ski", 20);
const e7Ski = fakeHex("e7/ski", 20);

export const shopLeaf: MockCertificate = {
  id: "shop",
  role: "leaf",
  commonName: "shop.example.org",
  subject: { rdns: [["CN", "shop.example.org"]] },
  issuer: trust("Example Trust E7"),
  algorithm: "ECDSA P-256",
  signatureAlgorithm: "ecdsa-with-SHA384",
  ...ids("shop"),
  aki: e7Ski,
  validity: {
    notBefore: "2026-11-02T06:31:12Z",
    notAfter: "2027-01-31T06:31:11Z",
  },
  sans: [
    { type: "dns", value: "shop.example.org" },
    { type: "dns", value: "www.shop.example.org" },
  ],
  status: "ok",
  inPath: true,
  extensions: [
    {
      name: "Key Usage",
      oid: "2.5.29.15",
      critical: true,
      values: ["Digital Signature"],
    },
    {
      name: "Extended Key Usage",
      oid: "2.5.29.37",
      critical: false,
      values: ["TLS Web Server Authentication (1.3.6.1.5.5.7.3.1)"],
    },
    {
      name: "Basic Constraints",
      oid: "2.5.29.19",
      critical: true,
      values: ["CA: false"],
    },
    {
      name: "Authority Information Access",
      oid: "1.3.6.1.5.5.7.1.1",
      critical: false,
      values: [
        "OCSP: http://ocsp.trust.example.net",
        "CA Issuers: http://e7.i.trust.example.net/",
      ],
    },
    {
      name: "CRL Distribution Points",
      oid: "2.5.29.31",
      critical: false,
      values: ["http://e7.c.trust.example.net/41.crl"],
    },
    {
      name: "Certificate Policies",
      oid: "2.5.29.32",
      critical: false,
      values: ["Domain validated (2.23.140.1.2.1)"],
    },
    {
      name: "Unknown extension",
      oid: "1.3.6.1.4.1.55555.7.1",
      critical: false,
      values: null,
      error: {
        en: "The length field announces 48 bytes, but only 31 follow. The rest of the certificate reads normally.",
        de: "Das Längenfeld kündigt 48 Bytes an, es folgen aber nur 31. Der Rest des Zertifikats lässt sich normal lesen.",
      },
    },
  ],
};

export const trustE7: MockCertificate = {
  id: "e7",
  role: "intermediate",
  commonName: "Example Trust E7",
  subject: trust("Example Trust E7"),
  issuer: trust("Example Trust Root X2"),
  algorithm: "ECDSA P-384",
  ...ids("e7"),
  ski: e7Ski,
  aki: rootX2Ski,
  validity: {
    notBefore: "2024-03-13T00:00:00Z",
    notAfter: "2029-03-12T23:59:59Z",
  },
  sans: [],
  status: "ok",
  inPath: true,
};

export const rootX2: MockCertificate = {
  id: "x2",
  role: "root",
  commonName: "Example Trust Root X2",
  subject: trust("Example Trust Root X2"),
  issuer: trust("Example Trust Root X2"),
  algorithm: "ECDSA P-384",
  ...ids("rootX2"),
  ski: rootX2Ski,
  aki: rootX2Ski,
  validity: {
    notBefore: "2020-09-04T00:00:00Z",
    notAfter: "2040-09-17T16:00:00Z",
  },
  sans: [],
  status: "ok",
  inPath: true,
};

export const rootX2Cross: MockCertificate = {
  id: "x2cross",
  role: "intermediate",
  commonName: "Example Trust Root X2",
  subject: trust("Example Trust Root X2"),
  issuer: {
    rdns: [
      ["CN", "Legacy Root CA 2010"],
      ["O", "Legacy Trust Ltd"],
    ],
  },
  algorithm: "ECDSA P-384",
  ...ids("rootX2cross"),
  ski: rootX2Ski,
  aki: legacySki,
  validity: {
    notBefore: "2021-01-20T19:14:03Z",
    notAfter: "2027-09-30T18:14:03Z",
  },
  sans: [],
  status: "ok",
  inPath: true,
};

export const legacyRoot: MockCertificate = {
  id: "legacy",
  role: "root",
  commonName: "Legacy Root CA 2010",
  subject: {
    rdns: [
      ["CN", "Legacy Root CA 2010"],
      ["O", "Legacy Trust Ltd"],
    ],
  },
  issuer: {
    rdns: [
      ["CN", "Legacy Root CA 2010"],
      ["O", "Legacy Trust Ltd"],
    ],
  },
  algorithm: "RSA 2048",
  ...ids("legacy"),
  ski: legacySki,
  aki: legacySki,
  validity: {
    notBefore: "2010-09-30T21:12:19Z",
    notAfter: "2025-09-30T14:01:15Z",
  },
  sans: [],
  status: "error",
  inPath: true,
};

export const crossFindings: readonly MockFinding[] = [
  {
    id: "c1",
    code: "VALIDITY.EXPIRED",
    severity: "error",
    title: { en: "Certificate expired", de: "Zertifikat abgelaufen" },
    subject: "Legacy Root CA 2010",
    what: {
      en: "Legacy Root CA 2010 expired on 30 Sept 2025. It ends the second path, through the cross-signed Root X2.",
      de: "Legacy Root CA 2010 ist am 30.09.2025 abgelaufen. Sie beendet den zweiten Pfad über die cross-signierte Root X2.",
    },
    why: {
      en: "Clients that do not know Root X2 build the second path and reject the chain.",
      de: "Clients, die Root X2 nicht kennen, bauen den zweiten Pfad und lehnen die Chain ab.",
    },
    fix: {
      en: "Leave the cross-signed certificate out of the bundle once all clients trust Root X2.",
      de: "Das cross-signierte Zertifikat aus dem Bundle nehmen, sobald alle Clients Root X2 vertrauen.",
    },
    source: "RFC 5280, 6.1.3 (a)(2)",
  },
  {
    id: "c2",
    code: "CHAIN.MULTIPLE_PATHS",
    severity: "info",
    title: {
      en: "Two possible paths through a cross-signed certificate",
      de: "Zwei mögliche Pfade über ein cross-signiertes Zertifikat",
    },
    subject: "shop.example.org",
    what: { en: "", de: "" },
    why: { en: "", de: "" },
    fix: { en: "", de: "" },
  },
];

/* ----------------------------------------------- inputs and inventory (S2) */

export const inputFindings: readonly MockFinding[] = [
  {
    id: "i1",
    code: "INPUT.UNRECOGNIZED",
    severity: "warning",
    title: {
      en: "Block not recognised",
      de: "Block nicht erkannt",
    },
    subject: "bundle.pem, lines 64–71",
    what: {
      en: "Between two certificates there are 8 lines that are neither PEM nor Base64. They start with “Bag Attributes”.",
      de: "Zwischen zwei Zertifikaten stehen 8 Zeilen, die weder PEM noch Base64 sind. Sie beginnen mit „Bag Attributes“.",
    },
    why: {
      en: "Usually harmless text from openssl pkcs12; some tools refuse bundles with extra text.",
      de: "Meist harmloser Text von openssl pkcs12; manche Werkzeuge lehnen Bundles mit Zusatztext ab.",
    },
    fix: {
      en: "Remove the lines, or export again with \u2011nokeys \u2011clcerts.",
      de: "Die Zeilen entfernen oder erneut mit \u2011nokeys \u2011clcerts exportieren.",
    },
  },
  {
    id: "i2",
    code: "INPUT.PRIVATE_KEY",
    severity: "warning",
    title: {
      en: "Input contains a private key",
      de: "Eingabe enthält einen Private Key",
    },
    subject: "Pasted text, private_key",
    what: { en: "", de: "" },
    why: { en: "", de: "" },
    fix: { en: "", de: "" },
  },
  {
    id: "i3",
    code: "INPUT.REPAIRED",
    severity: "info",
    title: {
      en: "Input repaired: line breaks restored",
      de: "Eingabe repariert: Zeilenumbrüche wiederhergestellt",
    },
    subject: "Pasted text, 3 blocks",
    what: { en: "", de: "" },
    why: { en: "", de: "" },
    fix: { en: "", de: "" },
    source: "RFC 7468",
  },
  {
    id: "i4",
    code: "CHAIN.DUPLICATE",
    severity: "info",
    title: {
      en: "Certificate appears twice",
      de: "Zertifikat steht doppelt im Bestand",
    },
    subject: "issuing_ca = ca_chain[0]",
    what: { en: "", de: "" },
    why: { en: "", de: "" },
    fix: { en: "", de: "" },
  },
];

export interface InventoryEntry {
  readonly id: string;
  readonly role: "root" | "intermediate" | "leaf";
  readonly name: string;
  readonly notBefore: string;
  readonly notAfter: string;
}

/** A team's inventory: several services, two CAs, mixed validity. */
export const inventory: readonly InventoryEntry[] = [
  {
    id: "root",
    role: "root",
    name: "Example Corp Root CA R1",
    notBefore: "2021-01-01T00:00:00Z",
    notAfter: "2041-01-01T00:00:00Z",
  },
  {
    id: "ca2",
    role: "intermediate",
    name: "Example Corp Issuing CA 2",
    notBefore: "2026-03-14T00:00:00Z",
    notAfter: "2031-03-14T00:00:00Z",
  },
  {
    id: "ca1",
    role: "intermediate",
    name: "Example Corp Issuing CA 1",
    notBefore: "2022-01-10T00:00:00Z",
    notAfter: "2027-01-10T00:00:00Z",
  },
  {
    id: "gateway",
    role: "leaf",
    name: "gateway.prod.example.com",
    notBefore: "2026-09-01T00:00:00Z",
    notAfter: "2026-12-04T00:00:00Z",
  },
  {
    id: "api",
    role: "leaf",
    name: "api.example.com",
    notBefore: "2026-09-20T09:14:00Z",
    notAfter: "2026-12-19T09:14:00Z",
  },
  {
    id: "auth",
    role: "leaf",
    name: "auth.example.com",
    notBefore: "2026-11-30T00:00:00Z",
    notAfter: "2027-02-28T00:00:00Z",
  },
  {
    id: "mq",
    role: "leaf",
    name: "mq-broker-01.internal.example.com",
    notBefore: "2026-10-15T00:00:00Z",
    notAfter: "2027-10-15T00:00:00Z",
  },
  {
    id: "staging",
    role: "leaf",
    name: "staging.example.com",
    notBefore: "2026-12-15T00:00:00Z",
    notAfter: "2027-03-15T00:00:00Z",
  },
  {
    id: "metrics",
    role: "leaf",
    name: "metrics.example.com",
    notBefore: "2026-11-20T00:00:00Z",
    notAfter: "2026-12-30T00:00:00Z",
  },
  {
    id: "vpn",
    role: "leaf",
    name: "vpn.example.com",
    notBefore: "2026-06-01T00:00:00Z",
    notAfter: "2027-06-01T00:00:00Z",
  },
];

/* ------------------------------------------------- CSR comparison (S6) */

export interface ComparisonRow {
  readonly field: string;
  readonly csr: readonly string[];
  readonly certificate: readonly string[];
  readonly result: "same" | "missing" | "added" | "changed";
  readonly note?: Readonly<Record<"en" | "de", string>>;
}

export const comparison: readonly ComparisonRow[] = [
  {
    field: "Public key",
    csr: ["EC P-256"],
    certificate: ["EC P-256"],
    result: "same",
    note: { en: "Same key", de: "Gleicher Key" },
  },
  {
    field: "Subject",
    csr: ["CN=api.example.com", "O=Example Corp", "OU=Platform"],
    certificate: ["CN=api.example.com", "O=Example Corp"],
    result: "changed",
    note: { en: "OU removed by the CA", de: "OU von der CA entfernt" },
  },
  {
    field: "SAN",
    csr: ["api.example.com", "api-internal.example.com", "api.example.net"],
    certificate: ["api.example.com", "api-internal.example.com"],
    result: "missing",
    note: { en: "api.example.net missing", de: "api.example.net fehlt" },
  },
  {
    field: "Key Usage",
    csr: ["Digital Signature"],
    certificate: ["Digital Signature"],
    result: "same",
    note: { en: "Same", de: "Gleich" },
  },
  {
    field: "Extended Key Usage",
    csr: ["TLS Web Server Authentication"],
    certificate: [
      "TLS Web Server Authentication",
      "TLS Web Client Authentication",
    ],
    result: "added",
    note: { en: "Client auth added", de: "Client-Auth ergänzt" },
  },
];

export const comparisonFindings: readonly MockFinding[] = [
  {
    id: "m1",
    code: "MATCH.SAN_MISSING",
    severity: "warning",
    title: {
      en: "SAN from the CSR missing in the certificate",
      de: "SAN aus dem CSR fehlt im Zertifikat",
    },
    subject: "api.example.net",
    what: {
      en: "The CSR asks for api.example.net; the certificate does not contain it.",
      de: "Der CSR verlangt api.example.net; das Zertifikat enthält den Namen nicht.",
    },
    why: {
      en: "Clients that connect as api.example.net get a name mismatch.",
      de: "Clients, die sich mit api.example.net verbinden, erhalten einen Namensfehler.",
    },
    fix: {
      en: "Check whether the Vault role allows example.net (allowed_domains), then issue again.",
      de: "Prüfen, ob die Vault-Rolle example.net erlaubt (allowed_domains), dann neu ausstellen.",
    },
  },
  {
    id: "m2",
    code: "MATCH.SUBJECT_CHANGED",
    severity: "info",
    title: {
      en: "The CA changed the subject",
      de: "Die CA hat das Subject verändert",
    },
    subject: "OU=Platform",
    what: { en: "", de: "" },
    why: { en: "", de: "" },
    fix: { en: "", de: "" },
  },
  {
    id: "m3",
    code: "MATCH.EXTENSION_CHANGED",
    severity: "info",
    title: {
      en: "Extension added by the CA",
      de: "Erweiterung von der CA ergänzt",
    },
    subject: "Extended Key Usage",
    what: { en: "", de: "" },
    why: { en: "", de: "" },
    fix: { en: "", de: "" },
  },
];

/* --------------------------------------------------- extreme data (S-01b-11) */

const services = [
  "api",
  "auth",
  "billing",
  "cache",
  "checkout",
  "db-proxy",
  "edge",
  "events",
  "files",
  "gateway",
  "grafana",
  "identity",
  "ingest",
  "jobs",
  "kafka",
  "ldap",
  "logs",
  "mail",
  "metrics",
  "mq",
  "notify",
  "payments",
  "queue",
  "reports",
  "search",
  "sso",
  "storage",
  "vault",
  "vpn",
  "web",
];

/** 50 leaves under two CAs, with all kinds of validity, for the long list. */
export const manyLeaves: readonly InventoryEntry[] = Array.from(
  { length: 50 },
  (_, index) => {
    const service = services[index % services.length] ?? "svc";
    const region = ["eu-central-1", "us-east-2", "ap-south-1"][index % 3];
    const offset = ((index * 37) % 400) - 40;
    const notAfter = new Date(Date.UTC(2026, 11, 7 + offset)).toISOString();
    // 397 days: the longest lifetime public TLS certificates had.
    const notBefore = new Date(
      Date.UTC(2026, 11, 7 + offset - 397),
    ).toISOString();
    return {
      id: `leaf-${String(index)}`,
      role: "leaf" as const,
      name:
        index === 7
          ? "very-long-service-name-for-the-internal-reporting-platform.region-eu-central-1.cluster-07.k8s.internal.example.com"
          : `${service}-${String(index).padStart(2, "0")}.${region ?? ""}.example.com`,
      notBefore,
      notAfter,
    };
  },
);

export const extremeLeaf: MockCertificate = {
  id: "extreme",
  role: "leaf",
  commonName:
    "very-long-service-name-for-the-internal-reporting-platform.region-eu-central-1.cluster-07.k8s.internal.example.com",
  subject: {
    rdns: [
      [
        "CN",
        "very-long-service-name-for-the-internal-reporting-platform.region-eu-central-1.cluster-07.k8s.internal.example.com",
      ],
      ["OU", "Plattform‮tset‬ Betrieb"],
      ["OU", "Abteilung für Zertifikatsverwaltung und Schlüsselmanagement"],
      ["O", "Müller & Söhne Industrie- und Handelsgesellschaft mbH"],
      ["L", "Frankfurt am Main"],
      ["ST", "Hessen"],
      ["C", "DE"],
      ["2.5.4.97", "VATDE-123456789"],
    ],
  },
  issuer: {
    rdns: [
      ["CN", "Example Corp Issuing CA 2"],
      ["O", "Example Corp"],
    ],
  },
  algorithm: "RSA 4096",
  ...ids("extreme"),
  aki: fakeHex("ca2/ski", 20),
  validity: {
    notBefore: "2026-01-01T00:00:00Z",
    notAfter: "2027-12-31T23:59:59Z",
  },
  sans: [
    ...Array.from({ length: 36 }, (_, index) => ({
      type: "dns" as const,
      value: `${services[index % services.length] ?? "svc"}-${String(index).padStart(2, "0")}.internal.example.com`,
    })),
    { type: "dns", value: "*.apps.example.com" },
    { type: "ip", value: "10.20.0.15" },
    { type: "ip", value: "2001:db8:85a3::8a2e:370:7334" },
    { type: "email", value: "pki-team@example.com" },
  ],
  status: "ok",
  inPath: true,
};
