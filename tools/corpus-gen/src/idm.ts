// SPDX-License-Identifier: Apache-2.0
/**
 * Generates corpus/idm (S-03-20): outputs in the formats of Red Hat IdM /
 * FreeIPA, synthetic from an own test CA (no real IdM samples, U6).
 *
 *   ipa-cert-show/   text of `ipa cert-show <serial>`: the certificate as
 *                    one line of Base64 DER behind "Certificate:"
 *   certmonger/      certificate and key as certmonger stores them (PEM)
 *
 *   pnpm --filter @pki-inspector/corpus-gen idm
 */
import { generateKeyPairSync } from "node:crypto";
import { type CaseSpec, pemFragments, writeCase } from "./cases.ts";
import {
  ATTR,
  EXT,
  KU,
  certificate,
  loadKey,
  pem,
  signer,
  simpleName,
  spkiOf,
  utc,
} from "./x509build.ts";

const generator = "tools/corpus-gen/src/idm.ts";
const validationTime = "2027-06-01T00:00:00Z";

const caKey = generateKeyPairSync("rsa", { modulusLength: 3072 }).privateKey;
const caSpki = spkiOf(caKey);
const caName = simpleName(
  [ATTR.O, "IPA.EXAMPLE.TEST"],
  [ATTR.CN, "Certificate Authority"],
);
const ca = certificate({
  serial: "01",
  issuer: caName,
  subject: caName,
  notBefore: utc("260101000000Z"),
  notAfter: utc("460101000000Z"),
  spki: caSpki,
  extensions: [
    EXT.basicConstraints(true),
    EXT.keyUsage([KU.digitalSignature, KU.keyCertSign, KU.cRLSign]),
    EXT.ski(caSpki),
  ],
  signer: signer(caKey),
});

const hostKey = loadKey("rsa-2048");
const hostSpki = spkiOf(hostKey);
const host = "host1.ipa.example.test";
const hostCertificate = certificate({
  serial: "0D",
  issuer: caName,
  subject: simpleName([ATTR.O, "IPA.EXAMPLE.TEST"], [ATTR.CN, host]),
  notBefore: utc("261207100000Z"),
  notAfter: utc("281207100000Z"),
  spki: hostSpki,
  extensions: [
    EXT.aki(caSpki),
    EXT.keyUsage([KU.digitalSignature, KU.keyEncipherment]),
    EXT.serverAuth(),
    EXT.sanDns(host),
    EXT.ski(hostSpki),
  ],
  signer: signer(caKey),
});

const base64 = (der: Uint8Array): string => Buffer.from(der).toString("base64");

const certShow = [
  "  Issuing CA: ipa",
  `  Certificate: ${base64(hostCertificate)}`,
  `  Subject: CN=${host},O=IPA.EXAMPLE.TEST`,
  "  Issuer: CN=Certificate Authority,O=IPA.EXAMPLE.TEST",
  "  Not Before: Mon Dec 07 10:00:00 2026 UTC",
  "  Not After: Thu Dec 07 10:00:00 2028 UTC",
  "  Serial number: 13",
  "  Serial number (hex): 0xD",
  "  Revoked: False",
  "",
].join("\n");

const cases: readonly CaseSpec[] = [
  {
    path: "idm/ipa-cert-show",
    description:
      "Output of ipa cert-show: the certificate as one Base64 line behind Certificate:",
    generator,
    validationTime,
    crossCheck: "format of ipa cert-show 13 (FreeIPA 4.12)",
    files: { "cert-show.txt": certShow },
    containers: ["ipa"],
    objects: { certificate: 1 },
    fragments: [{ ref: "cert-show.txt:line[2]", type: "certificate" }],
  },
  {
    path: "idm/certmonger",
    description:
      "Certificate, CA certificate and key as certmonger stores them for a host",
    generator,
    validationTime,
    files: {
      "host.crt": pem("CERTIFICATE", hostCertificate),
      "ca.crt": pem("CERTIFICATE", ca),
      "host.key": hostKey.export({ type: "pkcs8", format: "pem" }),
    },
    containers: ["pem", "pem", "pem"],
    objects: { certificate: 2, privateKey: 1 },
    fragments: [
      ...pemFragments("host.crt", "certificate"),
      ...pemFragments("ca.crt", "certificate"),
      ...pemFragments("host.key", "private-key"),
    ],
    findings: [{ code: "INPUT.PRIVATE_KEY", ref: "host.key" }],
  },
];

for (const spec of cases) {
  writeCase(spec);
}
