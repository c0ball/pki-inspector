// SPDX-License-Identifier: Apache-2.0
import type { FragmentId, InputId, ObjectId, SequenceId } from "./ids.ts";
import type { ObjectKind } from "./objects.ts";

export type InputKind = "file" | "paste";

/** An input as handed to the engine. Only the engine and the worker see the bytes. */
export interface NewInput {
  readonly name: string;
  readonly kind: InputKind;
  readonly bytes: Uint8Array;
}

/** Container format the detection layer recognised for a whole input. */
export type ContainerKind =
  | "pem"
  | "der"
  | "base64"
  | "json"
  | "vault-json"
  | "vault-table"
  | "ipa"
  | "pkcs7"
  | "unknown";

/** Public description of an input, part of every snapshot. */
export interface InputInfo {
  readonly id: InputId;
  readonly name: string;
  readonly kind: InputKind;
  readonly byteLength: number;
  readonly container: ContainerKind;
  readonly fragments: readonly FragmentId[];
}

/** Role of a field in a HashiCorp Vault response. */
export type VaultRole =
  "certificate" | "issuing_ca" | "ca_chain" | "private_key" | "csr";

/** Where a fragment was found inside its input. */
export type Location =
  | { readonly kind: "whole" }
  | {
      readonly kind: "pem-block";
      readonly index: number;
      readonly lineStart: number;
      readonly lineEnd: number;
      readonly label: string;
      readonly vaultRole?: VaultRole;
    }
  | {
      readonly kind: "json";
      readonly path: string;
      readonly vaultRole?: VaultRole;
    }
  | {
      readonly kind: "json-pem-block";
      readonly path: string;
      readonly index: number;
      readonly label: string;
      readonly vaultRole?: VaultRole;
    }
  | {
      /** A field line of a text output, e.g. `Certificate:` of `ipa cert-show`. */
      readonly kind: "text-line";
      readonly line: number;
      readonly label: string;
    }
  | {
      readonly kind: "pkcs7-entry";
      readonly parent: FragmentId;
      readonly index: number;
    };

/** A repair the tolerant reader applied to the block itself (S-02-9). */
export interface Repair {
  readonly kind:
    | "escaped-newlines"
    | "missing-line-breaks"
    | "whitespace"
    | "line-length"
    | "padding";
}

/** Why an input or fragment was not recognised (INPUT.UNRECOGNIZED, S-02-14). */
export type UnrecognizedReason =
  | "binary-unknown"
  | "pem-label-unknown"
  | "openssh-key"
  | "json-without-pki"
  | "text-without-pki"
  | "der-unknown";

/** Why a recognised fragment could not be read (INPUT.UNREADABLE, S-02-14). */
export type UnreadableReason =
  | "base64-invalid"
  | "pem-end-missing"
  | "der-truncated"
  | "der-invalid"
  /** An ML-DSA key whose seed and expanded key disagree (S-10-3). */
  | "key-inconsistent";

/** Machine-readable reason why a fragment did not become an object. */
export type ReasonCode =
  | UnrecognizedReason
  | UnreadableReason
  | "not-yet-supported"
  | "encrypted"
  | "limit-exceeded";

export type FragmentResult =
  | { readonly ok: true; readonly objectId: ObjectId }
  | { readonly ok: true; readonly children: readonly FragmentId[] }
  | {
      readonly ok: false;
      readonly reason: ReasonCode;
      readonly detail?: string;
    };

export interface Fragment {
  readonly id: FragmentId;
  readonly inputId: InputId;
  readonly location: Location;
  readonly encoding: "pem" | "der" | "base64";
  readonly detectedType:
    ObjectKind | "pkcs7" | "pkcs12" | "crl" | "public-key" | "unknown";
  readonly repairs: readonly Repair[];
  /** Position inside an ordered bundle (PEM file, `ca_chain`, `pem_bundle`). */
  readonly sequence?: { readonly id: SequenceId; readonly index: number };
  readonly result: FragmentResult;
}
