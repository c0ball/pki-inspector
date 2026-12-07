// SPDX-License-Identifier: Apache-2.0
/**
 * Details of a certificate (mockup of the S3 details view), built from the
 * value components. Field order follows the questions people ask: who is
 * it, until when, for which names, who issued it, which key, which
 * extensions, which identifiers.
 */
import { CheckCircleIcon } from "@phosphor-icons/react";
import { RoleBadge } from "../../src/components/icons/RoleIcon.tsx";
import { Notice } from "../../src/components/Notice.tsx";
import { StatusMark } from "../../src/components/status/StatusMark.tsx";
import {
  elapsedShare,
  formatDateTime,
  formatRelative,
} from "../../src/components/format/date.ts";
import { DateTimeValue } from "../../src/components/values/DateTimeValue.tsx";
import { DistinguishedName } from "../../src/components/values/DistinguishedName.tsx";
import { Fields, Section } from "../../src/components/values/Fields.tsx";
import { HexValue } from "../../src/components/values/HexValue.tsx";
import { SerialNumber } from "../../src/components/values/SerialNumber.tsx";
import { UnsafeText } from "../../src/components/values/UnsafeText.tsx";
import type { MockCertificate } from "../fixtures/types.ts";
import { useBilingual, type Bilingual } from "./copy.ts";
import styles from "./CertificateDetails.module.css";

const copy: Bilingual<
  | "issuedBy"
  | "selfIssued"
  | "expiresIn"
  | "expiredAgo"
  | "signatureValid"
  | "notInPath"
  | "validity"
  | "notBefore"
  | "notAfter"
  | "subject"
  | "sans"
  | "issuer"
  | "publicKey"
  | "algorithm"
  | "signature"
  | "extensions"
  | "critical"
  | "unreadable"
  | "identifiers"
  | "serial"
  | "sha256"
  | "sha1"
  | "ski"
  | "aki"
> = {
  en: {
    issuedBy: "Issued by {name}",
    selfIssued: "Self-issued",
    expiresIn: "Expires {relative}",
    expiredAgo: "Expired {relative}",
    signatureValid: "Signature valid",
    notInPath: "In no path",
    validity: "Validity",
    notBefore: "Not before",
    notAfter: "Not after",
    subject: "Subject",
    sans: "Subject Alternative Names",
    issuer: "Issuer",
    publicKey: "Public key",
    algorithm: "Algorithm",
    signature: "Signature",
    extensions: "Extensions",
    critical: "critical",
    unreadable: "This extension cannot be read",
    identifiers: "Identifiers",
    serial: "Serial number",
    sha256: "SHA-256 fingerprint",
    sha1: "SHA-1 fingerprint",
    ski: "Subject Key ID",
    aki: "Authority Key ID",
  },
  de: {
    issuedBy: "Ausgestellt von {name}",
    selfIssued: "Selbst ausgestellt",
    expiresIn: "Läuft {relative} ab",
    expiredAgo: "Abgelaufen {relative}",
    signatureValid: "Signatur gültig",
    notInPath: "In keinem Pfad",
    validity: "Laufzeit",
    notBefore: "Gültig ab",
    notAfter: "Gültig bis",
    subject: "Subject",
    sans: "Subject Alternative Names",
    issuer: "Issuer",
    publicKey: "Public Key",
    algorithm: "Algorithmus",
    signature: "Signatur",
    extensions: "Erweiterungen",
    critical: "kritisch",
    unreadable: "Diese Erweiterung lässt sich nicht lesen",
    identifiers: "Kennungen",
    serial: "Seriennummer",
    sha256: "SHA-256-Fingerprint",
    sha1: "SHA-1-Fingerprint",
    ski: "Subject Key ID",
    aki: "Authority Key ID",
  },
};

const sanLabel = { dns: "DNS", ip: "IP", email: "E-Mail", uri: "URI" } as const;

interface CertificateDetailsProps {
  readonly certificate: MockCertificate;
  readonly checkTime: string;
}

export function CertificateDetails({
  certificate,
  checkTime,
}: CertificateDetailsProps) {
  const { c, locale } = useBilingual(copy);
  const share = elapsedShare(
    certificate.validity.notBefore,
    certificate.validity.notAfter,
    checkTime,
  );
  const relative = formatRelative(
    certificate.validity.notAfter,
    checkTime,
    locale,
  );
  const issuerName = certificate.issuer.rdns[0]?.[1] ?? "";
  const lifetimeState =
    certificate.status === "error"
      ? "error"
      : certificate.status === "expiring"
        ? "warning"
        : "ok";
  return (
    <article className={styles.details}>
      <header className={styles.head}>
        <RoleBadge role={certificate.role} />
        <h3 className={styles.name}>
          <UnsafeText value={certificate.commonName} />
        </h3>
        <p className={styles.issuer}>
          {certificate.role === "root"
            ? c("selfIssued")
            : c("issuedBy", { name: issuerName })}
        </p>
        <div className={styles.badges}>
          {certificate.status === "expiring" && (
            <StatusMark
              state="expiring"
              variant="badge"
              label={c("expiresIn", { relative })}
            />
          )}
          {certificate.status === "error" && (
            <StatusMark
              state="error"
              variant="badge"
              label={c("expiredAgo", { relative })}
            />
          )}
          {certificate.inPath ? (
            <StatusMark
              state="ok"
              variant="badge"
              label={c("signatureValid")}
            />
          ) : (
            <StatusMark state="info" variant="badge" label={c("notInPath")} />
          )}
        </div>
      </header>

      <Section title={c("validity")}>
        <Fields
          fields={[
            {
              label: c("notBefore"),
              value: formatDateTime(certificate.validity.notBefore, locale),
            },
            {
              label: c("notAfter"),
              value: (
                <DateTimeValue
                  value={certificate.validity.notAfter}
                  checkTime={checkTime}
                />
              ),
            },
          ]}
        />
        <div
          className={styles.lifetime}
          data-state={lifetimeState}
          role="img"
          aria-label={`${String(Math.round(share * 100))} %`}
        >
          <span
            className={styles.lifetimeFill}
            style={{ inlineSize: `${String(share * 100)}%` }}
          />
        </div>
      </Section>

      <Section title={c("subject")}>
        <DistinguishedName
          rdns={certificate.subject.rdns.map(([type, value]) => ({
            type,
            value,
          }))}
        />
      </Section>

      {certificate.sans.length > 0 && (
        <Section title={c("sans")}>
          <Fields
            fields={certificate.sans.map((san) => ({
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

      <Section title={c("issuer")}>
        <DistinguishedName
          rdns={certificate.issuer.rdns.map(([type, value]) => ({
            type,
            value,
          }))}
        />
      </Section>

      <Section title={c("publicKey")}>
        <Fields
          fields={[
            { label: c("algorithm"), value: certificate.algorithm },
            ...(certificate.signatureAlgorithm === undefined
              ? []
              : [
                  {
                    label: c("signature"),
                    value: certificate.signatureAlgorithm,
                  },
                ]),
          ]}
        />
        {certificate.keyMatch !== undefined && (
          <p className={styles.keyMatch}>
            <CheckCircleIcon weight="fill" aria-hidden />
            {certificate.keyMatch[locale]}
          </p>
        )}
      </Section>

      {certificate.extensions !== undefined &&
        certificate.extensions.length > 0 && (
          <Section title={c("extensions")}>
            <ul className={styles.extensions}>
              {certificate.extensions.map((extension) => (
                <li key={extension.oid} className={styles.extension}>
                  <div className={styles.extensionHead}>
                    <span className={styles.extensionName}>
                      {extension.name}
                    </span>
                    {extension.critical && (
                      <span className={styles.critical}>{c("critical")}</span>
                    )}
                    <code className={styles.oid}>{extension.oid}</code>
                  </div>
                  {extension.values === null ? (
                    <Notice state="warning" title={c("unreadable")}>
                      {extension.error?.[locale]}
                    </Notice>
                  ) : (
                    <ul className={styles.extensionValues}>
                      {extension.values.map((value) => (
                        <li key={value}>{value}</li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </Section>
        )}

      <Section title={c("identifiers")}>
        <SerialNumber
          label={c("serial")}
          hex={certificate.serial.hex}
          decimal={certificate.serial.decimal}
        />
        <HexValue label={c("sha256")} value={certificate.fingerprints.sha256} />
        <HexValue label={c("sha1")} value={certificate.fingerprints.sha1} />
        <HexValue label={c("ski")} value={certificate.ski} />
        {certificate.role !== "root" && (
          <HexValue label={c("aki")} value={certificate.aki} />
        )}
      </Section>
    </article>
  );
}
