// SPDX-License-Identifier: Apache-2.0
/**
 * Details of a certificate (mockup 04, S-03-17). Field order follows the
 * questions people ask: who is it, until when, for which names, who issued
 * it, which key, which extensions, which identifiers, where it was found.
 */
import { mlDsaFields } from "./mlDsa.ts";
import { AlgorithmMarks } from "../algorithms/AlgorithmMarks.tsx";
import { KEY_CODES, SIGNATURE_CODES } from "../algorithms/marks.ts";
import {
  oidEntry,
  validityAt,
  type CertificateObject,
  type Snapshot,
} from "@pki-inspector/core";
import { RoleBadge } from "../../components/icons/RoleIcon.tsx";
import { StatusMark } from "../../components/status/StatusMark.tsx";
import {
  elapsedShare,
  formatDate,
  formatDateTime,
  formatRelative,
} from "../../components/format/date.ts";
import { DateTimeValue } from "../../components/values/DateTimeValue.tsx";
import { Fields, Section } from "../../components/values/Fields.tsx";
import { HexValue } from "../../components/values/HexValue.tsx";
import { SerialNumber } from "../../components/values/SerialNumber.tsx";
import { UnsafeText } from "../../components/values/UnsafeText.tsx";
import { useT } from "../../i18n/useT.ts";
import { usePreferences } from "../../state/preferences.ts";
import { algorithmLabel, kindOf, objectName } from "../inventory/objects.ts";
import { inNoPath } from "../analysis/graphInfo.ts";
import { generalName } from "./extensions.ts";
import { ExtractCsrDialog } from "../csr/ExtractCsrDialog.tsx";
import { IssuerSection } from "./IssuerSection.tsx";
import { SignatureBadge } from "./SignatureBadge.tsx";
import { ExtensionList, NameFields, Occurrences } from "./parts.tsx";
import styles from "./Details.module.css";

export function CertificateView({
  snapshot,
  certificate,
}: {
  readonly snapshot: Snapshot;
  readonly certificate: CertificateObject;
}) {
  const t = useT();
  const locale = usePreferences((state) => state.locale);
  const time = snapshot.validationTime;
  const { notBefore, notAfter } = certificate.validity;
  const validity = validityAt(notBefore, notAfter, time);
  const issuerName =
    certificate.issuer.rdns.flat().findLast((value) => value.type === "2.5.4.3")
      ?.value ?? certificate.issuer.display;
  const lifetimeState =
    validity.state === "valid"
      ? "ok"
      : validity.state === "expiring"
        ? "warning"
        : "error";
  const share =
    validity.state === "not-yet-valid"
      ? 0
      : elapsedShare(notBefore, notAfter, time);
  const signatureVerifiable =
    oidEntry(certificate.signatureAlgorithm.oid)?.verifiable !== false;
  return (
    <article className={styles.details}>
      <header className={styles.head}>
        <RoleBadge role={kindOf(certificate, t, snapshot).role} />
        <h3 className={styles.name}>
          <UnsafeText value={objectName(certificate, t)} />
        </h3>
        <p className={styles.issuer}>
          {certificate.summary.selfIssued ? (
            t("details.selfIssued")
          ) : (
            <>
              {t("details.issuedBy", { name: "" })}
              <UnsafeText value={issuerName} />
            </>
          )}
        </p>
        {
          <div className={styles.badges}>
            {validity.state === "expiring" && (
              <StatusMark
                state="expiring"
                variant="badge"
                label={t("details.expiresIn", {
                  relative: formatRelative(notAfter, time, locale),
                })}
              />
            )}
            {validity.state === "expired" && (
              <StatusMark
                state="error"
                variant="badge"
                label={t("details.expiredAgo", {
                  relative: formatRelative(notAfter, time, locale),
                })}
              />
            )}
            {validity.state === "not-yet-valid" && (
              <StatusMark
                state="error"
                variant="badge"
                label={t("details.validFrom", {
                  date: formatDate(notBefore, locale),
                })}
              />
            )}
            <SignatureBadge snapshot={snapshot} id={certificate.id} />
            {inNoPath(snapshot, certificate.id) && (
              <StatusMark
                state="info"
                variant="badge"
                label={t("details.inNoPath")}
              />
            )}
          </div>
        }
        <ExtractCsrDialog certificate={certificate} />
      </header>

      <Section title={t("details.validity")}>
        <Fields
          fields={[
            {
              label: t("details.notBefore"),
              value: formatDateTime(notBefore, locale),
            },
            {
              label: t("details.notAfter"),
              value: <DateTimeValue value={notAfter} checkTime={time} />,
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

      <Section title={t("details.subject")}>
        <NameFields name={certificate.subject} />
      </Section>

      {certificate.summary.subjectAltNames.length > 0 && (
        <Section title={t("details.sans")}>
          <Fields
            fields={certificate.summary.subjectAltNames.map((name) => {
              const [label = "", ...rest] = generalName(name).split(": ");
              const value = rest.join(": ");
              return {
                label,
                value:
                  name.type === "ip" ? (
                    <span className={styles.mono}>{value}</span>
                  ) : (
                    <UnsafeText value={value} />
                  ),
              };
            })}
          />
        </Section>
      )}

      <Section title={t("details.issuer")}>
        <NameFields name={certificate.issuer} />
      </Section>

      <IssuerSection snapshot={snapshot} id={certificate.id} />

      <Section title={t("details.publicKey")}>
        <Fields
          fields={[
            {
              label: t("details.algorithm"),
              value: (
                <>
                  {algorithmLabel(certificate.publicKey)}
                  <AlgorithmMarks objectId={certificate.id} codes={KEY_CODES} />
                </>
              ),
            },
            ...mlDsaFields(certificate.publicKey.oid, t, locale),
            {
              label: t("details.signature"),
              value: (
                <>
                  {`${certificate.signatureAlgorithm.name ?? certificate.signatureAlgorithm.oid}${
                    signatureVerifiable ? "" : `, ${t("details.notVerifiable")}`
                  }`}
                  <AlgorithmMarks
                    objectId={certificate.id}
                    codes={SIGNATURE_CODES}
                  />
                </>
              ),
            },
            {
              label: t("details.version"),
              value: `v${String(certificate.version)}`,
            },
          ]}
        />
      </Section>

      {certificate.extensions.length > 0 && (
        <Section title={t("details.extensions")}>
          <ExtensionList extensions={certificate.extensions} />
        </Section>
      )}

      <Section title={t("details.identifiers")}>
        <SerialNumber
          label={t("details.serial")}
          hex={certificate.serial.hex}
          decimal={certificate.serial.decimal}
        />
        <HexValue
          label={t("details.sha256")}
          value={certificate.fingerprints.sha256.toUpperCase()}
          bytesPerLine={11}
        />
        <HexValue
          label={t("details.sha1")}
          value={certificate.fingerprints.sha1.toUpperCase()}
        />
        {certificate.summary.ski !== null && (
          <HexValue
            label={t("details.ski")}
            value={certificate.summary.ski.toUpperCase()}
          />
        )}
        {certificate.summary.aki?.keyId != null && (
          <HexValue
            label={t("details.aki")}
            value={certificate.summary.aki.keyId.toUpperCase()}
          />
        )}
        <HexValue
          label={t("details.spki")}
          value={certificate.publicKey.spkiSha256.toUpperCase()}
          bytesPerLine={11}
        />
      </Section>

      <Occurrences snapshot={snapshot} objectId={certificate.id} />
    </article>
  );
}
