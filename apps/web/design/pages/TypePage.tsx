// SPDX-License-Identifier: Apache-2.0
import styles from "./pages.module.css";

const scale = [
  ["title1", "Example Corp Issuing CA 2"],
  ["title2", "api.example.com"],
  ["title3", "Subject Alternative Names"],
  ["headline", "Issuer not in inventory"],
  [
    "body",
    "Vault returned a different issuing CA than the one that signed the certificate.",
  ],
  ["footnote", "Leaf, ECDSA P-256, expires in 12 days"],
  ["caption", "SHA-256 fingerprint"],
] as const;

export function TypePage() {
  return (
    <div className={styles.stack}>
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Instrument Sans</h2>
        <ul className={styles.typeList}>
          {scale.map(([name, sample]) => (
            <li key={name} className={styles.typeRow}>
              <code className={styles.tokenName}>{name}</code>
              <span className={styles.typeSample} data-scale={name}>
                {sample}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Fragment Mono</h2>
        <p className={styles.note}>
          A single regular cut. Values are never bold; emphasis comes from the
          label, colour or surface.
        </p>
        <ul className={styles.typeList}>
          <li className={styles.typeRow}>
            <code className={styles.tokenName}>mono</code>
            <span className={styles.monoSample}>
              AE E2 FD D6 04 A4 6F CD 5D F0 4E 00 A0 EE 6B 55
            </span>
          </li>
          <li className={styles.typeRow}>
            <code className={styles.tokenName}>mono</code>
            <span className={styles.monoSample}>
              1.2.840.10045.4.3.2 · 0O 1lI 5S 8B
            </span>
          </li>
        </ul>
      </section>
    </div>
  );
}
