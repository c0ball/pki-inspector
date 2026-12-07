// SPDX-License-Identifier: Apache-2.0
/**
 * English explanations of the extensions (S-03-10): what the extension says,
 * in one or two sentences. The reference every other language must match.
 */
export const oidTextsEn: Readonly<Record<string, string>> = {
  "2.5.29.35":
    "Identifies the key of the issuer that signed this certificate; helps to find the right issuer when several share a name.",
  "2.5.29.14":
    "Identifies this certificate's public key; certificates it issues refer to it in their Authority Key Identifier.",
  "2.5.29.15":
    "What the key may be used for, such as signatures, key exchange or signing certificates.",
  "2.5.29.32":
    "The policies under which the certificate was issued, for example domain or organisation validation.",
  "2.5.29.33":
    "Declares which policies of the issuer's domain count as which policies in the subject's domain.",
  "2.5.29.17":
    "The names the certificate is valid for: host names, IP addresses, e-mail addresses or URIs. Clients check host names here, not in the CN.",
  "2.5.29.18": "Alternative names of the issuer.",
  "2.5.29.9": "Additional attributes of the subject, such as a date of birth.",
  "2.5.29.19":
    "Whether the certificate belongs to a CA that may issue certificates, and how many CAs may follow below it.",
  "2.5.29.30": "Limits the names that certificates below this CA may contain.",
  "2.5.29.36":
    "Requires explicit policies or forbids policy mappings after a number of further CAs.",
  "2.5.29.37":
    "The purposes the certificate may be used for, such as TLS server or client authentication.",
  "2.5.29.31":
    "Where to download the CRL that would list this certificate if it were revoked.",
  "2.5.29.54":
    "After how many further CAs the anyPolicy policy stops counting.",
  "2.5.29.46": "Where to find delta CRLs for this certificate.",
  "1.3.6.1.5.5.7.1.1":
    "Where to download the issuer's certificate (CA Issuers) and where to ask about revocation (OCSP).",
  "1.3.6.1.5.5.7.1.11":
    "Where to find information about services of the subject, typically of a CA.",
  "1.3.6.1.4.1.11129.2.4.2":
    "Proofs that the certificate was submitted to Certificate Transparency logs, which browsers require for public certificates.",
  "1.3.6.1.4.1.11129.2.4.3":
    "Marks a precertificate for Certificate Transparency; it must not be used as a certificate.",
};
