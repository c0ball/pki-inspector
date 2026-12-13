// SPDX-License-Identifier: Apache-2.0
/** Details of a CSR (mockup 10, S-03-24): what it requests, never a secret. */
import { usePreferences } from "../../state/preferences.ts";
import { mlDsaFields } from "./mlDsa.ts";
import { AlgorithmMarks } from "../algorithms/AlgorithmMarks.tsx";
import { KEY_CODES, SIGNATURE_CODES } from "../algorithms/marks.ts";
import { oidName, type CsrObject, type Snapshot } from "@pki-inspector/core";
import { RoleBadge } from "../../components/icons/RoleIcon.tsx";
import { Fields, Section } from "../../components/values/Fields.tsx";
import { HexValue } from "../../components/values/HexValue.tsx";
import { UnsafeText } from "../../components/values/UnsafeText.tsx";
import { useT } from "../../i18n/useT.ts";
import { algorithmLabel, objectName } from "../inventory/objects.ts";
import { generalName } from "./extensions.ts";
import { SignatureBadge } from "./SignatureBadge.tsx";
import { ExtensionList, NameFields, Occurrences } from "./parts.tsx";
import styles from "./Details.module.css";

export function CsrView({
  snapshot,
  csr,
}: {
  readonly snapshot: Snapshot;
  readonly csr: CsrObject;
}) {
  const t = useT();
  const locale = usePreferences((state) => state.locale);
  const sha256 = csr.id.startsWith("sha256:") ? csr.id.slice(7) : "";
  return (
    <article className={styles.details}>
      <header className={styles.head}>
        <RoleBadge role="csr" />
        <h3 className={styles.name}>
          <UnsafeText value={objectName(csr, t)} />
        </h3>
        <p className={styles.issuer}>{t("details.csrKind")}</p>
        <div className={styles.badges}>
          <SignatureBadge snapshot={snapshot} id={csr.id} />
        </div>
      </header>

      <Section title={t("details.requestedSubject")}>
        <NameFields name={csr.subject} />
      </Section>

      {csr.summary.subjectAltNames.length > 0 && (
        <Section title={t("details.requestedSans")}>
          <Fields
            fields={csr.summary.subjectAltNames.map((name) => {
              const [label = "", ...rest] = generalName(name).split(": ");
              return { label, value: <UnsafeText value={rest.join(": ")} /> };
            })}
          />
        </Section>
      )}

      <Section title={t("details.publicKey")}>
        <Fields
          fields={[
            {
              label: t("details.algorithm"),
              value: (
                <>
                  {algorithmLabel(csr.publicKey)}
                  <AlgorithmMarks objectId={csr.id} codes={KEY_CODES} />
                </>
              ),
            },
            ...mlDsaFields(csr.publicKey.oid, t, locale),
            {
              label: t("details.signature"),
              value: (
                <>
                  {csr.signatureAlgorithm.name ?? csr.signatureAlgorithm.oid}
                  <AlgorithmMarks objectId={csr.id} codes={SIGNATURE_CODES} />
                </>
              ),
            },
          ]}
        />
      </Section>

      {csr.requestedExtensions.length > 0 && (
        <Section title={t("details.requestedExtensions")}>
          <ExtensionList extensions={csr.requestedExtensions} />
        </Section>
      )}

      {csr.attributes.length > 0 && (
        <Section title={t("details.attributes")}>
          <ul className={styles.extensions}>
            {csr.attributes.map((attribute, index) => (
              <li
                key={`${attribute.oid}-${String(index)}`}
                className={styles.extension}
              >
                <div className={styles.extensionHead}>
                  <span className={styles.extensionName}>
                    {oidName(attribute.oid)}
                  </span>
                  <code className={styles.oid}>{attribute.oid}</code>
                </div>
                {attribute.masked === true ? (
                  <span className={styles.hidden}>{t("details.present")}</span>
                ) : attribute.value === undefined ? (
                  <span className={styles.hidden}>
                    {t("details.attributeUnreadable")}
                  </span>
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

      <Section title={t("details.identifiers")}>
        {sha256 !== "" && (
          <HexValue
            label={t("details.sha256Csr")}
            value={sha256.toUpperCase()}
            bytesPerLine={11}
          />
        )}
        <HexValue
          label={t("details.keyId")}
          value={csr.publicKey.keyIdSha1.toUpperCase()}
        />
        <HexValue
          label={t("details.spki")}
          value={csr.publicKey.spkiSha256.toUpperCase()}
          bytesPerLine={11}
        />
      </Section>

      <Occurrences snapshot={snapshot} objectId={csr.id} />
    </article>
  );
}
