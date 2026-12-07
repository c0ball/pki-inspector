// SPDX-License-Identifier: Apache-2.0
/**
 * Details of a CSR (mockup S-03-8, S-03-24). A CSR is a request, so the
 * view speaks of requested names and extensions; the signature badge is
 * the target state after S4.
 */
import { RoleBadge } from "../../src/components/icons/RoleIcon.tsx";
import { StatusMark } from "../../src/components/status/StatusMark.tsx";
import { DistinguishedName } from "../../src/components/values/DistinguishedName.tsx";
import { Fields, Section } from "../../src/components/values/Fields.tsx";
import { HexValue } from "../../src/components/values/HexValue.tsx";
import { UnsafeText } from "../../src/components/values/UnsafeText.tsx";
import type { MockCsr } from "../fixtures/types.ts";
import { useBilingual, type Bilingual } from "./copy.ts";
import { ExtensionList } from "./ExtensionList.tsx";
import { Occurrences } from "./Occurrences.tsx";
import styles from "./CertificateDetails.module.css";
import own from "./ObjectDetails.module.css";

const copy: Bilingual<
  | "kind"
  | "signatureValid"
  | "subject"
  | "sans"
  | "publicKey"
  | "algorithm"
  | "signature"
  | "extensions"
  | "attributes"
  | "present"
  | "identifiers"
  | "sha256"
  | "keyId"
  | "spki"
> = {
  en: {
    kind: "Certificate signing request",
    signatureValid: "Signature valid",
    subject: "Requested subject",
    sans: "Requested Subject Alternative Names",
    publicKey: "Public key",
    algorithm: "Algorithm",
    signature: "Signature",
    extensions: "Requested extensions",
    attributes: "Attributes",
    present: "present, value not shown",
    identifiers: "Identifiers",
    sha256: "SHA-256 of the CSR",
    keyId: "Key ID (SHA-1)",
    spki: "Public key (SHA-256)",
  },
  de: {
    kind: "Certificate Signing Request",
    signatureValid: "Signatur gültig",
    subject: "Beantragtes Subject",
    sans: "Beantragte Subject Alternative Names",
    publicKey: "Public Key",
    algorithm: "Algorithmus",
    signature: "Signatur",
    extensions: "Beantragte Erweiterungen",
    attributes: "Attribute",
    present: "vorhanden, Wert nicht angezeigt",
    identifiers: "Kennungen",
    sha256: "SHA-256 des CSR",
    keyId: "Key-ID (SHA-1)",
    spki: "Public Key (SHA-256)",
  },
};

const sanLabel = { dns: "DNS", ip: "IP", email: "E-Mail", uri: "URI" } as const;

export function CsrDetails({ csr }: { readonly csr: MockCsr }) {
  const { c } = useBilingual(copy);
  return (
    <article className={styles.details}>
      <header className={styles.head}>
        <RoleBadge role="csr" />
        <h3 className={styles.name}>
          <UnsafeText value={csr.commonName} />
        </h3>
        <p className={styles.issuer}>{c("kind")}</p>
        <div className={styles.badges}>
          <StatusMark state="ok" variant="badge" label={c("signatureValid")} />
        </div>
      </header>

      <Section title={c("subject")}>
        <DistinguishedName
          rdns={csr.subject.rdns.map(([type, value]) => ({ type, value }))}
        />
      </Section>

      {csr.sans.length > 0 && (
        <Section title={c("sans")}>
          <Fields
            fields={csr.sans.map((san) => ({
              label: sanLabel[san.type],
              value:
                san.type === "ip" ? (
                  <span className={styles.mono}>{san.value}</span>
                ) : (
                  <UnsafeText value={san.value} />
                ),
            }))}
          />
        </Section>
      )}

      <Section title={c("publicKey")}>
        <Fields
          fields={[
            { label: c("algorithm"), value: csr.algorithm },
            { label: c("signature"), value: csr.signatureAlgorithm },
          ]}
        />
      </Section>

      {csr.extensions.length > 0 && (
        <Section title={c("extensions")}>
          <ExtensionList extensions={csr.extensions} />
        </Section>
      )}

      {csr.attributes.length > 0 && (
        <Section title={c("attributes")}>
          <ul className={styles.extensions}>
            {csr.attributes.map((attribute) => (
              <li key={attribute.oid} className={styles.extension}>
                <div className={styles.extensionHead}>
                  <span className={styles.extensionName}>{attribute.name}</span>
                  <code className={styles.oid}>{attribute.oid}</code>
                </div>
                {attribute.value === null ? (
                  <span className={own.hidden}>{c("present")}</span>
                ) : (
                  <span>
                    <UnsafeText value={attribute.value} />
                  </span>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title={c("identifiers")}>
        <HexValue label={c("sha256")} value={csr.sha256} />
        <HexValue label={c("keyId")} value={csr.keyId} />
        <HexValue label={c("spki")} value={csr.spkiSha256} />
      </Section>

      <Occurrences occurrences={csr.occurrences} />
    </article>
  );
}
