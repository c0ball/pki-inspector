// SPDX-License-Identifier: Apache-2.0
/** Deutsche Erklärungen der Erweiterungen; gleiche Schlüssel wie texts.en.ts. */
export const oidTextsDe: Readonly<Record<string, string>> = {
  "2.5.29.35":
    "Kennzeichnet den Key des Ausstellers, der dieses Zertifikat signiert hat; hilft, den richtigen Aussteller zu finden, wenn mehrere gleich heißen.",
  "2.5.29.14":
    "Kennzeichnet den Public Key dieses Zertifikats; Zertifikate, die damit ausgestellt werden, verweisen in ihrer Authority Key ID darauf.",
  "2.5.29.15":
    "Wofür der Key verwendet werden darf, etwa für Signaturen, Schlüsselaustausch oder das Signieren von Zertifikaten.",
  "2.5.29.32":
    "Die Richtlinien, nach denen das Zertifikat ausgestellt wurde, zum Beispiel Domain- oder Organisationsprüfung.",
  "2.5.29.33":
    "Legt fest, welche Richtlinien des Ausstellers im Bereich des Subjects als welche Richtlinien gelten.",
  "2.5.29.17":
    "Die Namen, für die das Zertifikat gilt: Hostnamen, IP-Adressen, E-Mail-Adressen oder URIs. Clients prüfen Hostnamen hier, nicht im CN.",
  "2.5.29.18": "Weitere Namen des Ausstellers.",
  "2.5.29.9": "Zusätzliche Attribute des Subjects, etwa ein Geburtsdatum.",
  "2.5.29.19":
    "Ob das Zertifikat zu einer CA gehört, die Zertifikate ausstellen darf, und wie viele CAs darunter noch folgen dürfen.",
  "2.5.29.30":
    "Begrenzt die Namen, die Zertifikate unterhalb dieser CA enthalten dürfen.",
  "2.5.29.36":
    "Verlangt ausdrückliche Richtlinien oder verbietet Richtlinien-Zuordnungen nach einer Zahl weiterer CAs.",
  "2.5.29.37":
    "Die Zwecke, für die das Zertifikat verwendet werden darf, etwa TLS-Server- oder Client-Authentifizierung.",
  "2.5.29.31":
    "Wo die CRL zu finden ist, die dieses Zertifikat nach einer Sperrung aufführen würde.",
  "2.5.29.54":
    "Nach wie vielen weiteren CAs die Richtlinie anyPolicy nicht mehr gilt.",
  "2.5.29.46": "Wo Delta-CRLs für dieses Zertifikat zu finden sind.",
  "1.3.6.1.5.5.7.1.1":
    "Wo das Zertifikat des Ausstellers liegt (CA Issuers) und wo sich der Sperrstatus abfragen lässt (OCSP).",
  "1.3.6.1.5.5.7.1.11":
    "Wo Informationen zu Diensten des Subjects zu finden sind, meist einer CA.",
  "1.3.6.1.4.1.11129.2.4.2":
    "Belege, dass das Zertifikat in Certificate-Transparency-Logs eingetragen wurde; Browser verlangen das für öffentliche Zertifikate.",
  "1.3.6.1.4.1.11129.2.4.3":
    "Kennzeichnet ein Precertificate für Certificate Transparency; es darf nicht als Zertifikat verwendet werden.",
};
