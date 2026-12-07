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
    }
  | {
      readonly kind: "pkcs7-entry";
      readonly parent: FragmentId;
      readonly index: number;
    };

/** A repair the tolerant reader applied before it could decode a fragment. */
export interface Repair {
  readonly kind:
    | "crlf"
    | "json-escapes"
    | "whitespace"
    | "missing-line-breaks"
    | "surrounding-text";
}

/** Machine-readable reason why a fragment could not be read. */
export type ReasonCode =
  | "unrecognized"
  | "invalid-base64"
  | "truncated-der"
  | "invalid-der"
  | "unsupported-type"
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
  readonly detectedType: ObjectKind | "pkcs7" | "pkcs12" | "crl" | "unknown";
  readonly repairs: readonly Repair[];
  /** Position inside an ordered bundle (PEM file, `ca_chain`, `pem_bundle`). */
  readonly sequence?: { readonly id: SequenceId; readonly index: number };
  readonly result: FragmentResult;
}
