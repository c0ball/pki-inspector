// SPDX-License-Identifier: Apache-2.0
/** "Extract CSR" (V-07-3, S-07-1, S-07-7): a signed CSR, or a configuration. */
import type { CryptoBackend, KeyHandle } from "../crypto/types.ts";
import type { ObjectId } from "../model/ids.ts";
import type { CertificateObject, PrivateKeyObject } from "../model/objects.ts";
import type { Snapshot } from "../model/snapshot.ts";
import { OIDS } from "../parse/algorithm.ts";
import {
  buildCsr,
  csrFileBase,
  pem,
  requestableExtensions,
  type CsrSigner,
} from "./build.ts";
import { csrConfig, type CsrConfig } from "./config.ts";

export type CsrExtraction =
  | {
      readonly kind: "csr";
      readonly pem: string;
      readonly fileBase: string;
      /** Name of the input the private key came from. */
      readonly keyInput: string;
      /** OIDs of the extensions taken over. */
      readonly extensions: readonly string[];
    }
  | {
      readonly kind: "config";
      /** Why there is no CSR (S-07-5). */
      readonly reason: "no-key" | "not-importable" | "pss";
      readonly config: CsrConfig;
      readonly extensions: readonly string[];
    }
  | { readonly kind: "unavailable" };

function signerOf(key: PrivateKeyObject): CsrSigner | null {
  switch (key.algorithm) {
    case "rsa":
      return { kind: "rsa" };
    case "ed25519":
      return { kind: "ed25519" };
    case "ec": {
      const curve = key.params.curve;
      return curve === "P-256" || curve === "P-384" || curve === "P-521"
        ? { kind: "ecdsa", curve }
        : null;
    }
    case "ml-dsa":
      return key.publicKey === null
        ? null
        : { kind: "ml-dsa", oid: key.publicKey.oid };
    default:
      return null;
  }
}

function inputNameOf(snapshot: Snapshot, key: PrivateKeyObject): string {
  const fragment = snapshot.fragments.find(
    (entry) => entry.id === key.occurrences[0],
  );
  return (
    snapshot.inputs.find((input) => input.id === fragment?.inputId)?.name ?? ""
  );
}

/**
 * Looks for an importable private key with the certificate's public key and
 * signs the CSR with it; otherwise returns the configuration for OpenSSL.
 */
export async function extractCsr(
  snapshot: Snapshot,
  id: ObjectId,
  handleOf: (key: ObjectId) => KeyHandle | null,
  crypto: CryptoBackend,
): Promise<CsrExtraction> {
  const object = snapshot.objects.find((entry) => entry.id === id);
  if (object?.kind !== "certificate" || "parseError" in object) {
    return { kind: "unavailable" };
  }
  const certificate: CertificateObject = object;
  const extensions = requestableExtensions(certificate).map(
    (extension) => extension.oid,
  );
  const keys = snapshot.objects.filter(
    (entry): entry is PrivateKeyObject =>
      entry.kind === "private-key" &&
      entry.publicKey !== null &&
      entry.publicKey.spkiSha256 === certificate.publicKey.spkiSha256,
  );
  let reason: "no-key" | "not-importable" | "pss" = "no-key";
  for (const key of keys) {
    if (key.publicKey?.oid === OIDS.rsassaPss) {
      reason = "pss";
      continue;
    }
    const handle = handleOf(key.id);
    const signer = signerOf(key);
    if (handle === null || signer === null) {
      if (reason === "no-key") {
        reason = "not-importable";
      }
      continue;
    }
    const der = await buildCsr(certificate, handle, signer, crypto);
    return {
      kind: "csr",
      pem: pem("CERTIFICATE REQUEST", der),
      fileBase: csrFileBase(certificate),
      keyInput: inputNameOf(snapshot, key),
      extensions,
    };
  }
  return {
    kind: "config",
    reason,
    config: csrConfig(certificate),
    extensions,
  };
}
