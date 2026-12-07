// SPDX-License-Identifier: Apache-2.0
/**
 * Details of a private key (mockup S-03-8). Never a secret value: format,
 * algorithm, size or curve, the public key and where it came from, whether
 * the worker could import the key, and where the key was found.
 */
import { CheckCircleIcon, LockSimpleIcon } from "@phosphor-icons/react";
import { RoleBadge } from "../../src/components/icons/RoleIcon.tsx";
import { StatusMark } from "../../src/components/status/StatusMark.tsx";
import { Fields, Section } from "../../src/components/values/Fields.tsx";
import { HexValue } from "../../src/components/values/HexValue.tsx";
import type { MockKey } from "../fixtures/types.ts";
import { useBilingual, type Bilingual } from "./copy.ts";
import { Occurrences } from "./Occurrences.tsx";
import styles from "./CertificateDetails.module.css";
import own from "./ObjectDetails.module.css";

const copy: Bilingual<
  | "stays"
  | "derived"
  | "imported"
  | "notImported"
  | "key"
  | "format"
  | "algorithm"
  | "curve"
  | "publicKey"
  | "source"
  | "embedded"
  | "derivedSource"
  | "unavailable"
  | "keyId"
  | "spki"
> = {
  en: {
    stays:
      "Stays in the analysis worker; its private part is never shown, stored or exported.",
    derived: "Public key derived",
    imported: "Imported in the worker",
    notImported: "This browser cannot import the key",
    key: "Key",
    format: "Format",
    algorithm: "Algorithm",
    curve: "Curve",
    publicKey: "Public key",
    source: "Source",
    embedded: "Contained in the key",
    derivedSource:
      "Computed from the private key; the file does not contain it",
    unavailable: "Not available while the key is encrypted",
    keyId: "Key ID (SHA-1)",
    spki: "Public key (SHA-256)",
  },
  de: {
    stays:
      "Bleibt im Analyse-Worker; der private Teil wird nie angezeigt, gespeichert oder exportiert.",
    derived: "Public Key abgeleitet",
    imported: "Im Worker importiert",
    notImported: "Dieser Browser kann den Key nicht importieren",
    key: "Key",
    format: "Format",
    algorithm: "Algorithmus",
    curve: "Kurve",
    publicKey: "Public Key",
    source: "Herkunft",
    embedded: "Im Key enthalten",
    derivedSource: "Aus dem Private Key berechnet; die Datei enthält ihn nicht",
    unavailable: "Nicht verfügbar, solange der Key verschlüsselt ist",
    keyId: "Key-ID (SHA-1)",
    spki: "Public Key (SHA-256)",
  },
};

export function KeyDetails({ privateKey }: { readonly privateKey: MockKey }) {
  const { c, locale } = useBilingual(copy);
  const source = {
    embedded: c("embedded"),
    derived: c("derivedSource"),
    unavailable: c("unavailable"),
  }[privateKey.publicKeySource];
  return (
    <article className={styles.details}>
      <header className={styles.head}>
        <RoleBadge role="key" />
        <h3 className={styles.name}>{privateKey.name}</h3>
        <p className={own.kind}>
          <LockSimpleIcon aria-hidden />
          {c("stays")}
        </p>
        <div className={styles.badges}>
          {privateKey.importable ? (
            <StatusMark state="ok" variant="badge" label={c("imported")} />
          ) : (
            <StatusMark
              state="warning"
              variant="badge"
              label={c("notImported")}
            />
          )}
          {privateKey.publicKeySource === "derived" && (
            <StatusMark state="info" variant="badge" label={c("derived")} />
          )}
        </div>
      </header>

      <Section title={c("key")}>
        <Fields
          fields={[
            { label: c("format"), value: privateKey.format },
            { label: c("algorithm"), value: privateKey.algorithm },
            { label: c("curve"), value: privateKey.size },
          ]}
        />
      </Section>

      <Section title={c("publicKey")}>
        <Fields fields={[{ label: c("source"), value: source }]} />
        {privateKey.publicKeySource !== "unavailable" && (
          <>
            <HexValue label={c("keyId")} value={privateKey.keyId} />
            <HexValue label={c("spki")} value={privateKey.spkiSha256} />
          </>
        )}
        {privateKey.keyMatch !== undefined && (
          <p className={styles.keyMatch}>
            <CheckCircleIcon weight="fill" aria-hidden />
            {privateKey.keyMatch[locale]}
          </p>
        )}
      </Section>

      <Occurrences occurrences={privateKey.occurrences} />
    </article>
  );
}
