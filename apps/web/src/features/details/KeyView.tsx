// SPDX-License-Identifier: Apache-2.0
/**
 * Details of a private key (mockup 11, S-03-8): format, algorithm, size or
 * curve, the public key and where it came from, the import result. Never a
 * secret value; the snapshot holds none.
 */
import { mlDsaParameters } from "@pki-inspector/core";
import { usePreferences } from "../../state/preferences.ts";
import { mlDsaFields } from "./mlDsa.ts";
import { AlgorithmMarks } from "../algorithms/AlgorithmMarks.tsx";
import { KEY_CODES } from "../algorithms/marks.ts";
import { LockSimpleIcon } from "@phosphor-icons/react";
import type { PrivateKeyObject, Snapshot } from "@pki-inspector/core";
import { RoleBadge } from "../../components/icons/RoleIcon.tsx";
import { inputNameOf, keyComparisonsOf } from "../comparison/comparisonInfo.ts";
import { StatusMark } from "../../components/status/StatusMark.tsx";
import { Fields, Section } from "../../components/values/Fields.tsx";
import { HexValue } from "../../components/values/HexValue.tsx";
import { useT } from "../../i18n/useT.ts";
import { objectName } from "../inventory/objects.ts";
import { Occurrences } from "./parts.tsx";
import styles from "./Details.module.css";

export function KeyView({
  snapshot,
  privateKey,
}: {
  readonly snapshot: Snapshot;
  readonly privateKey: PrivateKeyObject;
}) {
  const t = useT();
  const locale = usePreferences((state) => state.locale);
  const algorithm = {
    rsa: "RSA",
    ec: "ECDSA",
    ed25519: "Ed25519",
    ed448: "Ed448",
    dsa: "DSA",
    // The parameter set, once the public key is known (S-10-6).
    "ml-dsa":
      mlDsaParameters(privateKey.publicKey?.oid ?? "")?.name ?? "ML-DSA",
    unknown: "",
  }[privateKey.algorithm];
  const size =
    privateKey.params.curve !== undefined
      ? { label: t("details.curve"), value: privateKey.params.curve }
      : privateKey.params.bits !== undefined
        ? {
            label: t("details.keySize"),
            value: t("details.bits", { bits: privateKey.params.bits }),
          }
        : null;
  return (
    <article className={styles.details}>
      <header className={styles.head}>
        <RoleBadge role="key" />
        <h3 className={styles.name}>{objectName(privateKey, t)}</h3>
        <p className={styles.kind}>
          <LockSimpleIcon aria-hidden />
          {t("details.keyStays")}
        </p>
        {(privateKey.importable !== null ||
          privateKey.publicKeySource === "derived") && (
          <div className={styles.badges}>
            {privateKey.importable === true && (
              <StatusMark
                state="ok"
                variant="badge"
                label={t("details.imported")}
              />
            )}
            {privateKey.importable === false && (
              <StatusMark
                state="warning"
                variant="badge"
                label={t("details.notImported")}
              />
            )}
            {privateKey.publicKeySource === "derived" && (
              <StatusMark
                state="info"
                variant="badge"
                label={t("details.derivedBadge")}
              />
            )}
          </div>
        )}
        {keyComparisonsOf(snapshot, privateKey.id).map((comparison) => {
          const partner = snapshot.objects.find(
            (entry) => entry.id === comparison.right,
          );
          return (
            <p key={comparison.id} className={styles.matches}>
              <StatusMark
                state="ok"
                label={t("details.matchesKey", {
                  name:
                    partner === undefined
                      ? comparison.right
                      : objectName(partner, t),
                  input: inputNameOf(snapshot, comparison.right),
                })}
              />
            </p>
          );
        })}
      </header>

      <Section title={t("details.key")}>
        <Fields
          fields={[
            {
              label: t("details.format"),
              value: t(`format.${privateKey.format}`),
            },
            ...(algorithm === ""
              ? []
              : [
                  {
                    label: t("details.algorithm"),
                    value: (
                      <>
                        {algorithm}
                        <AlgorithmMarks
                          objectId={privateKey.id}
                          codes={KEY_CODES}
                        />
                      </>
                    ),
                  },
                ]),
            ...(size === null ? [] : [size]),
            ...mlDsaFields(privateKey.publicKey?.oid, t, locale),
          ]}
        />
      </Section>

      <Section title={t("details.publicKey")}>
        <Fields
          fields={[
            {
              label: t("details.source"),
              value: t(`details.source.${privateKey.publicKeySource}`),
            },
          ]}
        />
        {privateKey.publicKey !== null && (
          <>
            <HexValue
              label={t("details.keyId")}
              value={privateKey.publicKey.keyIdSha1.toUpperCase()}
            />
            <HexValue
              label={t("details.spki")}
              value={privateKey.publicKey.spkiSha256.toUpperCase()}
              bytesPerLine={11}
            />
          </>
        )}
      </Section>

      <Occurrences snapshot={snapshot} objectId={privateKey.id} />
    </article>
  );
}
