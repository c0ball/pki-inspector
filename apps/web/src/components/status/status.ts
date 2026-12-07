// SPDX-License-Identifier: Apache-2.0
import type { MessageKey } from "../../i18n/messages.en.ts";

/**
 * The status states of the interface (S-01b-10). Severities of findings are
 * three of them; the others describe objects, edges and the inventory.
 */
export type StatusState =
  | "error"
  | "warning"
  | "info"
  | "ok"
  | "unverifiable"
  | "placeholder"
  | "expiring"
  | "privateKey";

/** Colour family of a state; tokens provide `--status-<family>` and `-bg`. */
export type StatusFamily = "error" | "warning" | "info" | "ok" | "neutral";

export const statusStates: readonly StatusState[] = [
  "error",
  "warning",
  "info",
  "ok",
  "unverifiable",
  "placeholder",
  "expiring",
  "privateKey",
];

/** "Not checkable" and "missing" are neutral: they are not failures (E10). */
export const statusFamily: Readonly<Record<StatusState, StatusFamily>> = {
  error: "error",
  warning: "warning",
  info: "info",
  ok: "ok",
  unverifiable: "neutral",
  placeholder: "neutral",
  expiring: "warning",
  privateKey: "warning",
};

export const statusLabelKey: Readonly<Record<StatusState, MessageKey>> = {
  error: "status.error",
  warning: "status.warning",
  info: "status.info",
  ok: "status.ok",
  unverifiable: "status.unverifiable",
  placeholder: "status.placeholder",
  expiring: "status.expiring",
  privateKey: "status.privateKey",
};
