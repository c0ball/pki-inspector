// SPDX-License-Identifier: Apache-2.0
/**
 * Turns the snapshot into what the inventory shows: a summary per input
 * ("1 certificate, 2 CA certificates, 1 private key"), a label, location and
 * short id per fragment. Derived on every render, never stored (data model 1).
 */
import type {
  Finding,
  Fragment,
  InputInfo,
  InventoryObject,
  ObjectId,
  Snapshot,
} from "@pki-inspector/core";
import type { Role } from "../../components/icons/RoleIcon.tsx";
import type { StatusState } from "../../components/status/status.ts";
import type { MessageKey } from "../../i18n/messages.en.ts";
import { oidName } from "@pki-inspector/core";
import { formatDate, formatDateTime } from "../../components/format/date.ts";
import type { Locale, MessageParams } from "../../i18n/i18n.ts";
import { isUnreadable, kindOf, objectName } from "./objects.ts";

type Translate = (key: MessageKey, params?: MessageParams) => string;

const caRoles = new Set(["issuing_ca", "ca_chain"]);

function vaultRole(fragment: Fragment): string | undefined {
  return "vaultRole" in fragment.location
    ? fragment.location.vaultRole
    : undefined;
}

export function objectOf(
  snapshot: Snapshot,
  fragment: Fragment,
): InventoryObject | undefined {
  const result = fragment.result;
  if (!result.ok || !("objectId" in result)) {
    return undefined;
  }
  return snapshot.objects.find((object) => object.id === result.objectId);
}

export function fragmentsOf(snapshot: Snapshot, input: InputInfo): Fragment[] {
  return snapshot.fragments.filter((fragment) => fragment.inputId === input.id);
}

/** "1 certificate, 2 CA certificates, 1 private key" for one input. */
export function summaryOf(
  snapshot: Snapshot,
  input: InputInfo,
  t: Translate,
): string {
  const certificates = new Set<string>();
  const caCertificates = new Set<string>();
  const csrs = new Set<string>();
  const keys = new Set<string>();
  const encrypted = new Set<string>();
  for (const fragment of fragmentsOf(snapshot, input)) {
    const object = objectOf(snapshot, fragment);
    if (object === undefined) {
      continue;
    }
    if (object.kind === "certificate") {
      if (caRoles.has(vaultRole(fragment) ?? "")) {
        caCertificates.add(object.id);
      } else {
        certificates.add(object.id);
      }
    } else if (object.kind === "csr") {
      csrs.add(object.id);
    } else if ("publicKeySource" in object) {
      if (object.publicKeySource === "unavailable") {
        encrypted.add(object.id);
      } else {
        keys.add(object.id);
      }
    }
  }
  // A certificate that also appears as a CA counts as CA certificate.
  for (const id of caCertificates) {
    certificates.delete(id);
  }
  const parts = [
    [certificates.size, "inventory.summary.certificate"],
    [caCertificates.size, "inventory.summary.caCertificate"],
    [csrs.size, "inventory.summary.csr"],
    [keys.size, "inventory.summary.privateKey"],
    [encrypted.size, "inventory.summary.encryptedKey"],
  ] as const;
  const text = parts
    .filter(([count]) => count > 0)
    .map(([count, key]) => t(key, { count }))
    .join(", ");
  return text === "" ? t("inventory.summary.nothing") : text;
}

export interface FragmentRow {
  readonly id: string;
  readonly role: Role;
  readonly label: string;
  readonly location: string;
  /** The object the fragment became, for selection. */
  readonly objectId?: ObjectId;
  readonly state?: StatusState;
  readonly stateLabel?: string;
}

export function locationOf(
  snapshot: Snapshot,
  fragment: Fragment,
  t: Translate,
): string {
  const location = fragment.location;
  switch (location.kind) {
    case "whole":
      return t("location.whole");
    case "pem-block":
      return location.lineStart === location.lineEnd
        ? t("location.line", { line: location.lineStart })
        : t("location.lines", {
            start: location.lineStart,
            end: location.lineEnd,
          });
    case "json":
      return location.path;
    case "text-line":
      return t("location.line", { line: location.line });
    case "json-pem-block":
      return t("location.block", {
        path: location.path,
        number: location.index + 1,
      });
    case "pkcs7-entry": {
      const parent = snapshot.fragments.find(
        (entry) => entry.id === location.parent,
      );
      return parent === undefined
        ? t("location.entry", { number: location.index + 1 })
        : t("location.inPkcs7", {
            parent: locationOf(snapshot, parent, t),
            number: location.index + 1,
          });
    }
  }
}

export function fragmentRow(
  snapshot: Snapshot,
  fragment: Fragment,
  t: Translate,
): FragmentRow {
  const object = objectOf(snapshot, fragment);
  const base = {
    id: fragment.id,
    location: locationOf(snapshot, fragment, t),
  };
  const result = fragment.result;
  if (!result.ok) {
    switch (result.reason) {
      case "not-yet-supported":
        return {
          ...base,
          role: "certificate",
          label:
            fragment.detectedType === "pkcs12"
              ? t("fragment.pkcs12")
              : fragment.detectedType === "crl"
                ? t("fragment.crl")
                : t("fragment.publicKey"),
          state: "info",
        };
      case "limit-exceeded":
        return {
          ...base,
          role: "placeholder",
          label: t("fragment.limit"),
          state: "error",
        };
      case "base64-invalid":
      case "pem-end-missing":
      case "der-truncated":
      case "der-invalid":
        return {
          ...base,
          role: "placeholder",
          label: t("fragment.unreadable"),
          state: "error",
        };
      default:
        return {
          ...base,
          role: "placeholder",
          label: t("fragment.unrecognized"),
          state: "warning",
        };
    }
  }
  if ("children" in result) {
    return { ...base, role: "certificate", label: t("fragment.pkcs7") };
  }
  if (object === undefined) {
    return { ...base, role: "certificate", label: t("fragment.certificate") };
  }
  const withObject = {
    ...base,
    objectId: object.id,
    label: objectName(object, t),
  };
  if (isUnreadable(object)) {
    return {
      ...withObject,
      role: "placeholder",
      state: "error",
      stateLabel: t("kind.unreadable"),
    };
  }
  if (object.kind === "private-key") {
    return { ...withObject, role: "key", state: "privateKey" };
  }
  if (object.kind === "csr") {
    return { ...withObject, role: "csr" };
  }
  const ca = caRoles.has(vaultRole(fragment) ?? "");
  const role = kindOf(object, t, snapshot).role;
  return {
    ...withObject,
    role: ca && role === "certificate" ? "intermediate" : role,
  };
}

/* ------------------------------------------------------------- findings */

const mb = (bytes: number): string =>
  `${String(Math.round(bytes / 1024 / 1024))} MB`;

function hexGroups(hex: string): string {
  return (hex.match(/../gu) ?? []).join(" ");
}

/**
 * Parameters of a finding in the user's language: codes become words, fragment
 * ids become locations, byte prefixes are grouped.
 */
export function localParams(
  snapshot: Snapshot,
  finding: Finding,
  t: Translate,
  locale: Locale = "en",
): MessageParams {
  const params: Record<string, string | number> = { ...finding.params };
  const word = (prefix: string, value: string | number | undefined) =>
    value === undefined ? "" : t(`${prefix}.${String(value)}` as MessageKey);
  if (typeof params.reason === "string") {
    params.reason = word("reason", params.reason);
  }
  if (typeof params.type === "string") {
    params.type = word("type", params.type);
  }
  if (typeof params.detected === "string") {
    params.detected = word("type", params.detected);
  }
  if (typeof params.repairs === "string") {
    params.repairs = params.repairs
      .split(",")
      .map((code) => word("repair", code))
      .join(", ");
  }
  if (typeof params.content === "string") {
    params.content = params.content
      .split(",")
      .map((code) => word("content", code))
      .join(", ");
  }
  if (typeof params.limit === "string") {
    const sizeLimit = params.limit.endsWith("-size");
    if (typeof params.value === "number" && sizeLimit) {
      params.value = mb(params.value);
    }
    params.limit = word("limit", params.limit);
  }
  const edge = finding.refs.find((ref) => ref.kind === "edge");
  const objectRef = finding.refs.find((ref) => ref.kind === "object");
  if (edge?.kind === "edge") {
    params.child = nameOfRef(snapshot, edge.from, t);
    params.issuer = nameOfRef(snapshot, edge.to, t);
  } else if (objectRef?.kind === "object") {
    params.child = nameOfRef(snapshot, objectRef.id, t);
  }
  for (const key of ["aki", "ski"] as const) {
    const value = params[key];
    if (typeof value === "string") {
      params[key] =
        value === "" ? t("findings.aiaNone") : hexGroups(value).toUpperCase();
    }
  }
  if (params.aia === "") {
    params.aia = t("findings.aiaNone");
  }
  if (typeof params.issuerAt === "string") {
    const fragment = snapshot.fragments.find(
      (entry) => entry.id === params.issuerAt,
    );
    params.issuerAt =
      fragment === undefined
        ? params.issuerAt
        : locationOf(snapshot, fragment, t);
  }
  if (typeof params.oid === "string") {
    params.oid = oidName(params.oid);
  }
  // MATCH.EXTENSION_CHANGED (S-06-8).
  if (typeof params.status === "string") {
    params.status = word("extensionStatus", params.status);
  }
  // Algorithm findings (S-09-2, S-09-6).
  if (typeof params.role === "string") {
    params.role = word("algRole", params.role);
  }
  for (const key of ["chrome", "microsoft"] as const) {
    if (typeof params[key] === "string") {
      params[key] = word("algState", params[key]);
    }
  }
  if (typeof params.asOf === "string") {
    params.asOf = formatDate(params.asOf, locale);
  }
  for (const key of ["notBefore", "notAfter"] as const) {
    const value = params[key];
    if (typeof value === "string") {
      params[key] = formatDateTime(value, locale);
    }
  }
  if (typeof params.firstBytes === "string") {
    params.firstBytes = hexGroups(params.firstBytes);
  }
  if (typeof params.first === "string") {
    const fragment = snapshot.fragments.find(
      (entry) => entry.id === params.first,
    );
    params.first =
      fragment === undefined ? params.first : locationOf(snapshot, fragment, t);
  }
  return params;
}

/** The object a finding is about, directly or through its fragment. */
export function objectOfFinding(
  snapshot: Snapshot,
  finding: Finding,
): ObjectId | null {
  for (const ref of finding.refs) {
    if (ref.kind === "object") {
      return ref.id;
    }
    if (ref.kind === "edge") {
      return ref.from;
    }
    if (ref.kind === "fragment") {
      const fragment = snapshot.fragments.find((entry) => entry.id === ref.id);
      const object =
        fragment === undefined ? undefined : objectOf(snapshot, fragment);
      if (object !== undefined) {
        return object.id;
      }
    }
  }
  return null;
}

/** Name of an object, or the expected subject of a placeholder. */
export function nameOfRef(
  snapshot: Snapshot,
  id: string,
  t: Translate,
): string {
  const object = snapshot.objects.find((entry) => entry.id === id);
  if (object !== undefined) {
    return objectName(object, t);
  }
  const placeholder = snapshot.graph.nodes.find(
    (node) => node.kind === "placeholder" && node.id === id,
  );
  return placeholder?.kind === "placeholder" ? placeholder.expectedSubject : id;
}

/** Where a finding points: input name, plus the fragment location. */
export function subjectOf(
  snapshot: Snapshot,
  finding: Finding,
  t: Translate,
): string {
  const ref = finding.refs[0];
  if (ref === undefined) {
    return "";
  }
  if (ref.kind === "input") {
    return snapshot.inputs.find((input) => input.id === ref.id)?.name ?? "";
  }
  if (ref.kind === "object") {
    return nameOfRef(snapshot, ref.id, t);
  }
  if (ref.kind === "edge") {
    // "child → issuer" (mockup 06); a placeholder shows the expected subject.
    return `${nameOfRef(snapshot, ref.from, t)} → ${nameOfRef(snapshot, ref.to, t)}`;
  }
  if (ref.kind === "fragment") {
    const fragment = snapshot.fragments.find((entry) => entry.id === ref.id);
    if (fragment === undefined) {
      return "";
    }
    const input = snapshot.inputs.find(
      (entry) => entry.id === fragment.inputId,
    );
    return `${input?.name ?? ""}, ${locationOf(snapshot, fragment, t)}`;
  }
  return "";
}
