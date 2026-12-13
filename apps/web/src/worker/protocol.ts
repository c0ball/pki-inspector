// SPDX-License-Identifier: Apache-2.0
import type {
  CsrExtraction,
  InputId,
  ObjectId,
  Snapshot,
} from "@pki-inspector/core";

/**
 * Inputs as handed to the worker. Files travel as File objects, so the main
 * thread never reads their bytes (S-01-12). Pasted text is copied once.
 */
export type InputPayload =
  | { readonly kind: "file"; readonly file: File }
  | { readonly kind: "paste"; readonly name: string; readonly text: string };

/** Messages from the user interface to the analysis worker. */
export type Command =
  | {
      readonly id: number;
      readonly type: "addInputs";
      readonly inputs: readonly InputPayload[];
    }
  | {
      readonly id: number;
      readonly type: "removeInput";
      readonly inputId: InputId;
    }
  | { readonly id: number; readonly type: "clear" }
  | {
      readonly id: number;
      readonly type: "setValidationTime";
      readonly time: string | null;
    }
  | {
      readonly id: number;
      readonly type: "setPrecautionary";
      /** Precautionary algorithm checks on or off (S-09-7). */
      readonly on: boolean;
    }
  | {
      readonly id: number;
      readonly type: "setPairing";
      readonly csr: ObjectId;
      /** `null` removes the pairing (S-06-2). */
      readonly certificate: ObjectId | null;
    }
  /** A CSR or OpenSSL configuration for a certificate (S-07-7). */
  | {
      readonly id: number;
      readonly type: "extractCsr";
      readonly certificate: ObjectId;
    }
  /** Test builds only: blocks the worker to exercise the timeout. */
  | { readonly id: number; readonly type: "debugHang" };

/** Messages from the analysis worker to the user interface. */
export type WorkerMessage =
  | {
      readonly id: number;
      readonly type: "snapshot";
      readonly snapshot: Snapshot;
    }
  | {
      readonly id: number;
      readonly type: "csr";
      readonly result: CsrExtraction;
    }
  | { readonly id: number; readonly type: "fatal"; readonly message: string }
  | {
      readonly type: "progress";
      readonly done: number;
      readonly total: number;
    };

/** Distributes Omit over a union, unlike the built-in Omit. */
export type CommandWithoutId = Command extends infer C
  ? C extends Command
    ? Omit<C, "id">
    : never
  : never;
