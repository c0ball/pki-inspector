// SPDX-License-Identifier: Apache-2.0
/**
 * What the object list and the details say about an object (S-03-16): its
 * name, a provisional kind until S4 knows roles, the validity traffic light
 * and the algorithm. Derived on every render.
 */
import {
  oidName,
  validityAt,
  type CertificateObject,
  type InventoryObject,
  type PrivateKeyObject,
  type PublicKeyInfo,
  type Snapshot,
  type UnreadableObject,
} from "@pki-inspector/core";
import type { ObjectListItem } from "../../components/ObjectList.tsx";
import {
  graphNode,
  inNoPath,
  roleIcon,
  roleLabelKey,
} from "../analysis/graphInfo.ts";
import type { Role } from "../../components/icons/RoleIcon.tsx";
import { formatDate, formatRelative } from "../../components/format/date.ts";
import type { Locale, MessageParams } from "../../i18n/i18n.ts";
import type { MessageKey } from "../../i18n/messages.en.ts";

export type Translate = (key: MessageKey, params?: MessageParams) => string;

export const isUnreadable = (
  object: InventoryObject,
): object is UnreadableObject => "parseError" in object;

export const isCertificate = (
  object: InventoryObject,
): object is CertificateObject =>
  object.kind === "certificate" && !isUnreadable(object);

export const isKey = (object: InventoryObject): object is PrivateKeyObject =>
  object.kind === "private-key";

/** RSA 2048, ECDSA P-256, Ed25519 … for a public key. */
export function algorithmLabel(
  key: PublicKeyInfo | null,
  oid?: string,
): string {
  if (key === null) {
    return oid === undefined ? "" : oidName(oid);
  }
  switch (key.algorithm) {
    case "rsa":
      return `RSA ${String(key.rsa?.bits ?? "")}`.trim();
    case "ec":
      return `ECDSA ${key.ec?.curve ?? ""}`.trim();
    case "ed25519":
      return "Ed25519";
    case "ed448":
      return "Ed448";
    case "dsa":
      return "DSA";
    case "ml-dsa":
      return oidName(key.oid);
    case "unknown":
      return oidName(key.oid);
  }
}

function keyAlgorithmLabel(key: PrivateKeyObject): string {
  if (key.publicKey !== null) {
    return algorithmLabel(key.publicKey).replace(/^ECDSA /u, "EC ");
  }
  switch (key.algorithm) {
    case "rsa":
      return key.params.bits === undefined
        ? "RSA"
        : `RSA ${String(key.params.bits)}`;
    case "ec":
      return `EC ${key.params.curve ?? ""}`.trim();
    default:
      return key.algorithm === "unknown" ? "" : key.algorithm.toUpperCase();
  }
}

/** The name an object goes by in lists and in the details head. */
export function objectName(object: InventoryObject, t: Translate): string {
  if (isUnreadable(object)) {
    return t("object.unreadable", { type: t(`type.${object.kind}`) });
  }
  if (isKey(object)) {
    if (object.publicKeySource === "unavailable") {
      return t("object.encryptedKeyName");
    }
    const algorithm = keyAlgorithmLabel(object);
    return algorithm === ""
      ? t("role.key")
      : t("object.keyName", { algorithm });
  }
  const cn = object.subject.rdns
    .flat()
    .findLast((value) => value.type === "2.5.4.3")?.value;
  if (cn !== undefined && cn !== "") {
    return cn;
  }
  const san = object.summary.subjectAltNames[0]?.value;
  if (san !== undefined) {
    return san;
  }
  return object.subject.display === ""
    ? t("object.emptySubject")
    : object.subject.display;
}

/**
 * Role of an object: from the chain graph (S-04-13), or the provisional kind
 * of S3 where the graph has none.
 */
export function kindOf(
  object: InventoryObject,
  t: Translate,
  snapshot?: Snapshot,
): { readonly role: Role; readonly label: string } {
  const node =
    snapshot === undefined ? undefined : graphNode(snapshot, object.id);
  if (node !== undefined && !isUnreadable(object)) {
    return { role: roleIcon(node.role), label: t(roleLabelKey[node.role]) };
  }
  if (isUnreadable(object)) {
    return { role: "placeholder", label: t("kind.unreadable") };
  }
  if (isKey(object)) {
    return { role: "key", label: t("role.key") };
  }
  if (object.kind === "csr") {
    return { role: "csr", label: t("kind.csr") };
  }
  if (object.summary.isCA === true) {
    return object.summary.selfIssued
      ? { role: "root", label: t("kind.selfSignedCa") }
      : { role: "intermediate", label: t("kind.ca") };
  }
  return { role: "certificate", label: t("kind.certificate") };
}

/** The list entry of an object, with the validity traffic light for certificates. */
export function objectListItem(
  object: InventoryObject,
  time: string,
  t: Translate,
  locale: Locale,
  snapshot?: Snapshot,
): ObjectListItem & { readonly rank: number; readonly sortTime: number } {
  const kind = kindOf(object, t, snapshot);
  const role = kind.role;
  // "Intermediate, in no path" (mockup 06).
  const label =
    snapshot !== undefined && inNoPath(snapshot, object.id)
      ? t("meta.inNoPath", { kind: kind.label })
      : kind.label;
  const base = { id: object.id, role, name: objectName(object, t) };
  if (isUnreadable(object)) {
    return {
      ...base,
      state: "error",
      meta: t("meta.unreadable", {
        reason: t(`reason.${object.parseError.reason}`),
      }),
      rank: 0,
      sortTime: 0,
    };
  }
  if (isKey(object)) {
    const format = t(`format.${object.format}`);
    return {
      ...base,
      state: "privateKey",
      meta:
        object.importable === null
          ? t("meta.key", { format })
          : t(object.importable ? "meta.keyImported" : "meta.keyNotImported", {
              format,
            }),
      rank: 3,
      sortTime: Number.MAX_SAFE_INTEGER,
    };
  }
  if (object.kind === "csr") {
    return {
      ...base,
      state: "ok",
      meta: t("meta.csr", { algorithm: algorithmLabel(object.publicKey) }),
      rank: 3,
      sortTime: Number.MAX_SAFE_INTEGER,
    };
  }
  const { notBefore, notAfter } = object.validity;
  const validity = validityAt(notBefore, notAfter, time);
  const sortTime = Date.parse(notAfter);
  switch (validity.state) {
    case "expired":
      return {
        ...base,
        state: "error",
        stateLabel: t("validity.expired"),
        meta: t("meta.expired", {
          kind: label,
          relative: formatRelative(notAfter, time, locale),
        }),
        rank: 0,
        sortTime,
      };
    case "not-yet-valid":
      return {
        ...base,
        state: "error",
        stateLabel: t("validity.notYetValid"),
        meta: t("meta.notYetValid", {
          kind: label,
          date: formatDate(notBefore, locale),
        }),
        rank: 0,
        sortTime,
      };
    case "expiring":
      return {
        ...base,
        state: "expiring",
        meta: t("meta.expiring", {
          kind: label,
          relative: formatRelative(notAfter, time, locale),
        }),
        rank: 1,
        sortTime,
      };
    case "valid":
      return {
        ...base,
        state: "ok",
        meta: t("meta.valid", {
          kind: label,
          date: formatDate(notAfter, locale),
        }),
        rank: 2,
        sortTime,
      };
  }
}

export type ObjectSort = "validity" | "name";

/** Objects for the list: by validity (errors, warnings, valid; then by expiry) or by name (S-03-5). */
export function objectList(
  snapshot: Snapshot,
  sort: ObjectSort,
  t: Translate,
  locale: Locale,
): ObjectListItem[] {
  const items = snapshot.objects.map((object) =>
    objectListItem(object, snapshot.validationTime, t, locale, snapshot),
  );
  items.sort((a, b) =>
    sort === "name"
      ? a.name.localeCompare(b.name, locale)
      : a.rank - b.rank ||
        a.sortTime - b.sortTime ||
        a.name.localeCompare(b.name, locale),
  );
  return items.map(({ rank: _rank, sortTime: _sortTime, ...item }) => item);
}
