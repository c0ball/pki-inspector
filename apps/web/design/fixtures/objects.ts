// SPDX-License-Identifier: Apache-2.0
/**
 * Mockup data for the CSR and key details (S-03-8): a CSR for
 * api.example.com, its EC key without an embedded public key, and the
 * certificate the CA issued for it. Invented; no real systems.
 */
import { fakeHex } from "./scenarios.ts";
import type { MockCsr, MockKey } from "./types.ts";

const keyId = fakeHex("api-key/keyid", 20);
const spkiSha256 = fakeHex("api-key/spki", 32);

export const apiCsr: MockCsr = {
  id: "csr",
  commonName: "api.example.com",
  subject: {
    rdns: [
      ["CN", "api.example.com"],
      ["OU", "Platform"],
      ["O", "Example Corp"],
      ["C", "DE"],
    ],
  },
  algorithm: "ECDSA P-256",
  signatureAlgorithm: "ecdsa-with-SHA256",
  keyId,
  spkiSha256,
  sha256: fakeHex("api-csr/sha256", 32),
  sans: [
    { type: "dns", value: "api.example.com" },
    { type: "dns", value: "api-internal.example.com" },
    { type: "dns", value: "api.example.net" },
  ],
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
  ],
  attributes: [
    { name: "challengePassword", oid: "1.2.840.113549.1.9.7", value: null },
    {
      name: "unstructuredName",
      oid: "1.2.840.113549.1.9.2",
      value: "platform-team",
    },
  ],
  occurrences: [{ input: "api.csr", location: "line 1" }],
};

export const apiKey: MockKey = {
  id: "key",
  name: "EC P-256, private key",
  format: "SEC1 (EC PRIVATE KEY)",
  algorithm: "ECDSA",
  size: "P-256",
  publicKeySource: "derived",
  importable: true,
  keyId,
  spkiSha256,
  occurrences: [
    { input: "api.key", location: "line 1" },
    { input: "vault-issue.json", location: "data.private_key" },
  ],
  keyMatch: {
    en: "Used by the certificate and the CSR for api.example.com",
    de: "Gehört zum Zertifikat und zum CSR für api.example.com",
  },
};
