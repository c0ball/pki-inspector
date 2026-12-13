// SPDX-License-Identifier: Apache-2.0
/**
 * The algorithm findings every certificate in a generated case brings
 * (sprint 9, S-09-2 and S-09-4), derived with node:crypto and so independent
 * of the engine's parser. writeCase adds them, so a later run of a generator
 * keeps them; algorithm-findings.test.ts checks them against the corpus.
 *
 * Only certificates: CSRs and private keys with such keys, and the findings
 * of the precautionary checks, are listed by the case itself.
 */
import { createHash, X509Certificate } from "node:crypto";

export interface ExpectedFinding {
  readonly code: string;
  readonly ref: string;
}

const PEM_CERTIFICATE =
  /-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/gu;

const idOf = (der: Uint8Array): string =>
  `sha256:${createHash("sha256").update(der).digest("hex")}`;

/** Readable certificates of the input files, each once, in reading order. */
export function certificatesOf(
  files: Readonly<Record<string, string | Uint8Array>>,
): X509Certificate[] {
  const seen = new Set<string>();
  const out: X509Certificate[] = [];
  const add = (input: string | Buffer): void => {
    let certificate: X509Certificate;
    try {
      certificate = new X509Certificate(input);
    } catch {
      return; // the engine cannot read it either, or it is no certificate
    }
    const id = idOf(certificate.raw);
    if (!seen.has(id)) {
      seen.add(id);
      out.push(certificate);
    }
  };
  for (const content of Object.values(files)) {
    if (typeof content === "string") {
      // Vault JSON carries PEM with escaped line breaks.
      const text = content.replaceAll("\\n", "\n");
      for (const block of text.match(PEM_CERTIFICATE) ?? []) {
        add(block);
      }
    } else {
      add(Buffer.from(content));
    }
  }
  return out;
}

export function certificateAlgorithmFindings(
  files: Readonly<Record<string, string | Uint8Array>>,
  aliases: Readonly<Record<string, string>> = {},
): ExpectedFinding[] {
  const aliasById = new Map(
    Object.entries(aliases).map(([alias, id]) => [id, alias]),
  );
  const findings: ExpectedFinding[] = [];
  for (const certificate of certificatesOf(files)) {
    const id = idOf(certificate.raw);
    const ref = aliasById.get(id) ?? id;
    const key = certificate.publicKey;
    const details = key.asymmetricKeyDetails;
    if (certificate.ca && details?.namedCurve === "prime256v1") {
      findings.push({ code: "ALG.CA_KEY_P256_DISTRUST", ref });
    }
    if (
      key.asymmetricKeyType === "rsa" &&
      details?.modulusLength !== undefined &&
      details.modulusLength < 2048
    ) {
      findings.push({ code: "ALG.RSA_KEY_TOO_SMALL", ref });
    }
  }
  return findings;
}

export { idOf as certificateId };
