// SPDX-License-Identifier: Apache-2.0
/**
 * Types of the mockup data (S-01b-11), close to the core data model where it
 * exists; later sprints replace them with real snapshots.
 */
import type { CertificateObject, Severity } from "@pki-inspector/core";
import type { Role } from "../../src/components/icons/RoleIcon.tsx";
import type { StatusState } from "../../src/components/status/status.ts";
import type { Localized } from "../kit/copy.ts";

export interface MockName {
  readonly rdns: readonly (readonly [string, string])[];
}

export interface MockExtension {
  readonly name: string;
  readonly oid: string;
  readonly critical: boolean;
  /** Readable values; null when the extension could not be read. */
  readonly values: readonly string[] | null;
  readonly error?: Localized;
}

export interface MockCertificate extends Pick<
  CertificateObject,
  "serial" | "validity" | "fingerprints"
> {
  readonly id: string;
  readonly role: Role;
  readonly commonName: string;
  readonly subject: MockName;
  readonly issuer: MockName;
  readonly algorithm: string;
  readonly signatureAlgorithm?: string;
  readonly ski: string;
  readonly aki: string;
  readonly sans: readonly {
    readonly type: "dns" | "ip" | "email" | "uri";
    readonly value: string;
  }[];
  readonly status: StatusState;
  readonly inPath: boolean;
  readonly extensions?: readonly MockExtension[];
  /** Text of the key-match line in the details, if a key matches. */
  readonly keyMatch?: Localized;
}

export interface MockFinding {
  readonly id: string;
  readonly code: string;
  readonly severity: Severity;
  readonly title: Localized;
  readonly subject: string;
  readonly what: Localized;
  readonly why: Localized;
  readonly fix: Localized;
  readonly source?: string;
}
