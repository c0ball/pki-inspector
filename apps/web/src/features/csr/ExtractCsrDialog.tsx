// SPDX-License-Identifier: Apache-2.0
/**
 * "Extract CSR" (V-07-3, S-07-5): a CSR with the certificate's subject, SANs
 * and requestable extensions, signed in the worker with the matching private
 * key, or the OpenSSL configuration to build it with one's own key.
 */
import {
  findingTextsDe,
  findingTextsEn,
  type CertificateObject,
  type CsrConfigNote,
  type CsrExtraction,
  type FindingCode,
} from "@pki-inspector/core";
import { DownloadSimpleIcon, FileTextIcon } from "@phosphor-icons/react";
import { Fragment, useEffect, useState } from "react";
import { Button } from "react-aria-components";
import controls from "../../components/controls.module.css";
import { Dialog } from "../../components/Dialog.tsx";
import { StatusMark } from "../../components/status/StatusMark.tsx";
import { CopyButton } from "../../components/values/CopyButton.tsx";
import { UnsafeText } from "../../components/values/UnsafeText.tsx";
import { useT } from "../../i18n/useT.ts";
import type { MessageKey } from "../../i18n/messages.en.ts";
import { useEngine } from "../../state/engine.ts";
import { usePreferences } from "../../state/preferences.ts";
import { algorithmFindingsOf } from "../algorithms/marks.ts";
import { extensionView, generalName } from "../details/extensions.ts";
import styles from "./ExtractCsr.module.css";

/** Saves text as a file through a `blob:` URL; nothing leaves the browser. */
export function download(fileName: string, text: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
  // Revoke after the browser has taken the file.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

/** What goes into the CSR (V-07-4), shown before anything is copied. */
function TakenOver({
  certificate,
  extensions,
}: {
  readonly certificate: CertificateObject;
  readonly extensions: readonly string[];
}) {
  const t = useT();
  const rows = certificate.extensions
    .filter(
      (extension) =>
        extensions.includes(extension.oid) && extension.oid !== "2.5.29.17",
    )
    .map(extensionView);
  return (
    <section aria-labelledby="csr-taken" className={styles.section}>
      <h3 id="csr-taken" className={styles.heading}>
        {t("csr.taken")}
      </h3>
      <dl className={styles.fields}>
        <dt>{t("csr.subject")}</dt>
        <dd>
          <UnsafeText
            value={
              certificate.subject.display === ""
                ? "–"
                : certificate.subject.display
            }
          />
        </dd>
        {certificate.summary.subjectAltNames.length > 0 && (
          <>
            <dt>{t("csr.san")}</dt>
            <dd>
              <ul className={styles.list}>
                {certificate.summary.subjectAltNames.map((name, index) => (
                  <li key={index}>
                    <UnsafeText value={generalName(name)} />
                  </li>
                ))}
              </ul>
            </dd>
          </>
        )}
        {rows.map((row) => (
          <div key={row.oid} className={styles.fieldRow}>
            <dt>{row.name}</dt>
            <dd>
              {(row.values ?? []).join(", ")}
              {row.critical && (
                <span className={styles.critical}> {t("csr.critical")}</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
      <p className={styles.hint}>{t("csr.notTaken")}</p>
    </section>
  );
}

function Block({
  text,
  what,
  label,
  command = false,
}: {
  readonly text: string;
  readonly what: string;
  readonly label: string;
  /** A command wraps between words only, never after a hyphen. */
  readonly command?: boolean;
}) {
  return (
    <div className={styles.block}>
      <pre
        aria-label={label}
        tabIndex={0}
        className={command ? styles.command : undefined}
      >
        {command
          ? text.split(" ").map((word, index) => (
              <Fragment key={index}>
                {index > 0 && " "}
                <span className={styles.word}>{word}</span>
              </Fragment>
            ))
          : text}
      </pre>
      <CopyButton value={text} what={what} />
    </div>
  );
}

/** Findings a new CSR with the same key would carry over (S-09-10). */
const CARRIED_OVER: readonly FindingCode[] = [
  "ALG.CA_KEY_P256_DISTRUST",
  "ALG.RSA_KEY_TOO_SMALL",
  "ALG.KEY_UNDER_SUSPICION",
];

/**
 * The key's algorithm findings before the CSR. Without a loaded key it also
 * gives the command for a new key on P-384, named as the command below takes
 * it (S-07-3).
 */
function AlgorithmNotes({
  certificate,
  newKeyFile,
}: {
  readonly certificate: CertificateObject;
  readonly newKeyFile?: string;
}) {
  const t = useT();
  const locale = usePreferences((state) => state.locale);
  const snapshot = useEngine((state) => state.snapshot);
  const texts = locale === "de" ? findingTextsDe : findingTextsEn;
  const findings = algorithmFindingsOf(snapshot, certificate.id, CARRIED_OVER);
  if (findings.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby="csr-algorithm" className={styles.section}>
      <h3 id="csr-algorithm" className={styles.heading}>
        {t("csr.algorithm.heading")}
      </h3>
      <ul className={styles.notes}>
        {findings.map((finding) => (
          <li key={finding.code}>
            <StatusMark
              state={finding.severity}
              label={texts[finding.code].title}
            />
          </li>
        ))}
      </ul>
      <p className={styles.hint}>{t("csr.algorithm.sameKey")}</p>
      {newKeyFile !== undefined && (
        <>
          <p className={styles.hint}>{t("csr.algorithm.newKey")}</p>
          <Block
            text={`openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-384 -out ${newKeyFile}`}
            what={t("csr.copyCommand")}
            label={t("csr.copyCommand")}
            command
          />
        </>
      )}
    </section>
  );
}

function Result({
  certificate,
  result,
}: {
  readonly certificate: CertificateObject;
  readonly result: CsrExtraction;
}) {
  const t = useT();
  if (result.kind === "unavailable") {
    return <p className={styles.hint}>{t("csr.failed")}</p>;
  }
  if (result.kind === "csr") {
    const file = `${result.fileBase}.csr`;
    return (
      <>
        <TakenOver certificate={certificate} extensions={result.extensions} />
        <AlgorithmNotes certificate={certificate} />
        <section aria-labelledby="csr-result" className={styles.section}>
          <h3 id="csr-result" className={styles.heading}>
            {t("csr.request")}
          </h3>
          <p className={styles.signed}>
            <StatusMark
              state="privateKey"
              label={t("csr.signedWith", { input: result.keyInput })}
            />
          </p>
          <Block text={result.pem} what={t("csr.copyCsr")} label={file} />
          <Button
            className={controls.button}
            onPress={() => {
              download(file, result.pem, "application/pkcs10");
            }}
          >
            <DownloadSimpleIcon aria-hidden />
            {t("csr.download", { file })}
          </Button>
        </section>
      </>
    );
  }
  const config = result.config;
  return (
    <>
      <TakenOver certificate={certificate} extensions={result.extensions} />
      <AlgorithmNotes
        certificate={certificate}
        {...(config.ok ? { newKeyFile: `${config.fileBase}.key` } : {})}
      />
      <section aria-labelledby="csr-config" className={styles.section}>
        <h3 id="csr-config" className={styles.heading}>
          {t("csr.configuration")}
        </h3>
        <p className={styles.hint}>
          {t(`csr.reason.${result.reason}` as MessageKey)}
        </p>
        {config.ok ? (
          <>
            <Block
              text={config.config}
              what={t("csr.copyConfig")}
              label={`${config.fileBase}.cnf`}
            />
            <Button
              className={controls.button}
              onPress={() => {
                download(`${config.fileBase}.cnf`, config.config, "text/plain");
              }}
            >
              <DownloadSimpleIcon aria-hidden />
              {t("csr.download", { file: `${config.fileBase}.cnf` })}
            </Button>
            <p className={styles.hint}>{t("csr.command")}</p>
            {certificate.publicKey.algorithm === "ml-dsa" && (
              // openssl req knows ML-DSA from OpenSSL 3.5 on (S-10-4).
              <p className={styles.hint}>{t("csr.mlDsaOpenssl")}</p>
            )}
            <Block
              text={config.command}
              what={t("csr.copyCommand")}
              label={t("csr.copyCommand")}
              command
            />
            {config.notes.length > 0 && (
              <ul className={styles.notes}>
                {config.notes.map((note: CsrConfigNote) => (
                  <li key={note}>
                    <StatusMark
                      state={note === "value-too-long" ? "warning" : "info"}
                      label={t(`csr.note.${note}` as MessageKey)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <StatusMark state="error" label={t("csr.controlCharacters")} />
        )}
      </section>
    </>
  );
}

function Content({ certificate }: { readonly certificate: CertificateObject }) {
  const t = useT();
  const extractCsr = useEngine((state) => state.extractCsr);
  const [result, setResult] = useState<CsrExtraction | "failed" | null>(null);
  useEffect(() => {
    let current = true;
    extractCsr(certificate.id).then(
      (value) => {
        if (current) {
          setResult(value);
        }
      },
      () => {
        if (current) {
          setResult("failed");
        }
      },
    );
    return () => {
      current = false;
    };
  }, [certificate.id, extractCsr]);
  if (result === null) {
    return <p className={styles.hint}>{t("csr.loading")}</p>;
  }
  if (result === "failed") {
    return <p className={styles.hint}>{t("csr.failed")}</p>;
  }
  return <Result certificate={certificate} result={result} />;
}

export function ExtractCsrDialog({
  certificate,
}: {
  readonly certificate: CertificateObject;
}) {
  const t = useT();
  return (
    <Dialog
      size="wide"
      title={t("csr.title")}
      trigger={
        <Button
          className={[controls.button, styles.trigger]
            .filter(Boolean)
            .join(" ")}
        >
          <FileTextIcon aria-hidden />
          {t("csr.extract")}
        </Button>
      }
    >
      <Content certificate={certificate} />
    </Dialog>
  );
}
