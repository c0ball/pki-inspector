// SPDX-License-Identifier: Apache-2.0
/**
 * Comparisons of CSR, certificate and private key (S-06-2 to S-06-4, S-06-8):
 * which objects are paired, what the CA changed, and the MATCH findings.
 */
import {
  findingDefinition,
  type Finding,
  type FindingCode,
} from "../findings/catalog.ts";
import type { FindingRef } from "../findings/types.ts";
import type { Comparison } from "../model/comparison.ts";
import type { Graph, Role } from "../model/graph.ts";
import type { ComparisonId, ObjectId } from "../model/ids.ts";
import type {
  CertificateObject,
  CsrObject,
  ExtensionInfo,
  GeneralName,
  InventoryObject,
  NameInfo,
  PrivateKeyObject,
  PublicKeyInfo,
} from "../model/objects.ts";
import { normalizeValue } from "../parse/name.ts";

const SUBJECT_ALT_NAME = "2.5.29.17";
/** Extensions whose addition by the CA counts (S-06-4). */
const COUNTED_WHEN_ADDED = ["2.5.29.15", "2.5.29.37", "2.5.29.19"] as const;

/** A CSR paired by hand with a certificate (S-06-2 c). */
export type Pairings = ReadonlyMap<ObjectId, ObjectId>;

const readable = (object: InventoryObject): boolean =>
  !("parseError" in object);
const isCertificate = (object: InventoryObject): object is CertificateObject =>
  object.kind === "certificate" && readable(object);
const isCsr = (object: InventoryObject): object is CsrObject =>
  object.kind === "csr" && readable(object);
const isKey = (object: InventoryObject): object is PrivateKeyObject =>
  object.kind === "private-key";

function finding(
  code: FindingCode,
  refs: readonly FindingRef[],
  params: Readonly<Record<string, string | number>> = {},
): Finding {
  return { code, severity: findingDefinition(code).severity, refs, params };
}

/** Same name for the table and the finding: `dns:api.example.com`. */
export const generalNameText = (name: GeneralName): string =>
  `${name.type}:${name.value}`;

/** DNS names and e-mail addresses compare without case (S-06-4). */
function nameKey(name: GeneralName): string {
  const value =
    name.type === "dns" || name.type === "email"
      ? name.value.toLowerCase()
      : name.value;
  return `${name.type}:${value}`;
}

export function compareSubjectAltNames(
  requested: readonly GeneralName[],
  issued: readonly GeneralName[],
): NonNullable<Comparison["subjectAltNames"]> {
  const issuedKeys = new Set(issued.map(nameKey));
  const requestedKeys = new Set(requested.map(nameKey));
  return {
    kept: requested.filter((name) => issuedKeys.has(nameKey(name))),
    missing: requested.filter((name) => !issuedKeys.has(nameKey(name))),
    added: issued.filter((name) => !requestedKeys.has(nameKey(name))),
  };
}

/** Attributes as `OU=Platform`, compared in the form of S-04-3. */
function attributes(name: NameInfo): { key: string; text: string }[] {
  return name.rdns.flat().map((value) => ({
    key: `${value.type}=${normalizeValue(value)}`,
    text: `${value.shortName ?? value.type}=${value.value}`,
  }));
}

function compareSubjects(
  requested: NameInfo,
  issued: NameInfo,
): Pick<Comparison, "subject" | "subjectChanges"> {
  if (requested.normalized === issued.normalized) {
    return { subject: "same" };
  }
  const before = attributes(requested);
  const after = attributes(issued);
  const afterKeys = new Set(after.map((entry) => entry.key));
  const beforeKeys = new Set(before.map((entry) => entry.key));
  return {
    subject: "changed",
    subjectChanges: {
      removed: before
        .filter((entry) => !afterKeys.has(entry.key))
        .map((entry) => entry.text),
      added: after
        .filter((entry) => !beforeKeys.has(entry.key))
        .map((entry) => entry.text),
    },
  };
}

const sameBytes = (a: Uint8Array, b: Uint8Array): boolean =>
  a.length === b.length && a.every((byte, index) => byte === b[index]);

function compareExtensions(
  requested: readonly ExtensionInfo[],
  issued: readonly ExtensionInfo[],
): NonNullable<Comparison["extensions"]> {
  const result: {
    oid: string;
    status: "kept" | "changed" | "missing" | "added";
  }[] = [];
  for (const extension of requested) {
    if (extension.oid === SUBJECT_ALT_NAME) {
      continue;
    }
    const match = issued.find((entry) => entry.oid === extension.oid);
    result.push({
      oid: extension.oid,
      status:
        match === undefined
          ? "missing"
          : sameBytes(match.der, extension.der) &&
              match.critical === extension.critical
            ? "kept"
            : "changed",
    });
  }
  for (const oid of COUNTED_WHEN_ADDED) {
    const requestedIt = requested.some((entry) => entry.oid === oid);
    if (!requestedIt && issued.some((entry) => entry.oid === oid)) {
      result.push({ oid, status: "added" });
    }
  }
  return result;
}

const comparisonId = (left: ObjectId, right: ObjectId): ComparisonId =>
  `cmp:${left}|${right}` as ComparisonId;

const sameSpki = (a: PublicKeyInfo | null, b: PublicKeyInfo | null): boolean =>
  a !== null && b !== null && a.spkiSha256 === b.spkiSha256;

function csrComparison(
  csr: CsrObject,
  certificate: CertificateObject,
  origin: Comparison["origin"],
): Comparison {
  return {
    id: comparisonId(csr.id, certificate.id),
    kind: "csr-certificate",
    left: csr.id,
    right: certificate.id,
    origin,
    sameKey: sameSpki(csr.publicKey, certificate.publicKey),
    ...compareSubjects(csr.subject, certificate.subject),
    subjectAltNames: compareSubjectAltNames(
      csr.summary.subjectAltNames,
      certificate.summary.subjectAltNames,
    ),
    extensions: compareExtensions(
      csr.requestedExtensions,
      certificate.extensions,
    ),
  };
}

/** All comparisons of the inventory (S-06-2). */
export function buildComparisons(
  objects: readonly InventoryObject[],
  graph: Graph,
  pairings: Pairings,
): Comparison[] {
  const byId = new Map(objects.map((object) => [object.id, object]));
  const roleOf = (id: ObjectId): Role | undefined => {
    const node = graph.nodes.find(
      (entry) => entry.kind === "object" && entry.objectId === id,
    );
    return node?.kind === "object" ? node.role : undefined;
  };
  const sameKey = graph.edges.filter((edge) => edge.kind === "same-key");
  const comparisons: Comparison[] = [];

  const csrs = objects.filter(isCsr);
  const certificates = objects.filter(isCertificate);
  const paired = new Set<ObjectId>();
  for (const csr of csrs) {
    for (const edge of sameKey) {
      const certificate = edge.from === csr.id ? byId.get(edge.to) : undefined;
      if (certificate !== undefined && isCertificate(certificate)) {
        comparisons.push(csrComparison(csr, certificate, "same-key"));
        paired.add(csr.id);
        paired.add(certificate.id);
      }
    }
  }
  // By hand (c), for CSRs without a partner of the same key.
  for (const [csrId, certificateId] of pairings) {
    const csr = byId.get(csrId);
    const certificate = byId.get(certificateId);
    if (
      csr !== undefined &&
      isCsr(csr) &&
      !paired.has(csr.id) &&
      certificate !== undefined &&
      isCertificate(certificate)
    ) {
      comparisons.push(csrComparison(csr, certificate, "manual"));
      paired.add(csr.id);
      paired.add(certificate.id);
    }
  }
  // Exactly one CSR and one leaf without partner (b).
  const lonelyCsrs = csrs.filter((csr) => !paired.has(csr.id));
  const lonelyLeaves = certificates.filter((certificate) => {
    const role = roleOf(certificate.id);
    return (
      (role === "leaf" || role === "self-signed-leaf") &&
      !paired.has(certificate.id)
    );
  });
  const [onlyCsr] = lonelyCsrs;
  const [onlyLeaf] = lonelyLeaves;
  if (
    lonelyCsrs.length === 1 &&
    lonelyLeaves.length === 1 &&
    onlyCsr !== undefined &&
    onlyLeaf !== undefined
  ) {
    comparisons.push(csrComparison(onlyCsr, onlyLeaf, "single-pair"));
  }

  // Keys: structural only (S-06-3); certificates through the graph's
  // same-key edges, CSRs by their SPKI.
  for (const key of objects.filter(isKey)) {
    const partners = [
      ...sameKey
        .filter((edge) => edge.from === key.id)
        .map((edge) => byId.get(edge.to)),
      ...csrs.filter((csr) => sameSpki(key.publicKey, csr.publicKey)),
    ];
    for (const partner of partners) {
      if (partner !== undefined && readable(partner)) {
        comparisons.push({
          id: comparisonId(key.id, partner.id),
          kind: "key-object",
          left: key.id,
          right: partner.id,
          origin: "same-key",
          sameKey: true,
        });
      }
    }
  }
  return comparisons;
}

/** The MATCH findings of the comparisons and keys (S-06-8). */
export function comparisonFindings(
  objects: readonly InventoryObject[],
  comparisons: readonly Comparison[],
): Finding[] {
  const out: Finding[] = [];
  const byId = new Map(objects.map((object) => [object.id, object]));
  const keyLabel = (id: ObjectId): string => {
    const object = byId.get(id);
    const key =
      object !== undefined && "publicKey" in object ? object.publicKey : null;
    if (key === null) {
      return "";
    }
    const size = key.rsa?.bits ?? key.ec?.curve;
    return size === undefined
      ? key.algorithm
      : `${key.algorithm} ${String(size)}`;
  };
  for (const comparison of comparisons) {
    if (comparison.kind !== "csr-certificate") {
      continue;
    }
    const ref: FindingRef = {
      kind: "edge",
      from: comparison.left,
      to: comparison.right,
    };
    if (comparison.sameKey === false) {
      out.push(
        finding("MATCH.CSR_KEY_DIFFERS", [ref], {
          csrKey: keyLabel(comparison.left),
          certificateKey: keyLabel(comparison.right),
        }),
      );
    }
    const names = comparison.subjectAltNames;
    for (const name of names?.missing ?? []) {
      out.push(
        finding("MATCH.SAN_MISSING", [ref], {
          nameType: name.type,
          value: name.value,
        }),
      );
    }
    if (names !== undefined && names.added.length > 0) {
      out.push(
        finding("MATCH.SAN_ADDED", [ref], {
          names: names.added.map(generalNameText).join(", "),
        }),
      );
    }
    if (comparison.subject === "changed") {
      out.push(
        finding("MATCH.SUBJECT_CHANGED", [ref], {
          removed: comparison.subjectChanges?.removed.join(", ") ?? "",
          added: comparison.subjectChanges?.added.join(", ") ?? "",
        }),
      );
    }
    for (const extension of comparison.extensions ?? []) {
      if (extension.status !== "kept") {
        out.push(
          finding("MATCH.EXTENSION_CHANGED", [ref], {
            oid: extension.oid,
            status: extension.status,
          }),
        );
      }
    }
  }
  for (const key of objects.filter(isKey)) {
    const ref: FindingRef = { kind: "object", id: key.id };
    if (key.publicKey === null) {
      out.push(
        finding("MATCH.KEY_CHECK_UNAVAILABLE", [ref], {
          reason:
            key.publicKeySource === "unavailable"
              ? "encrypted"
              : "no-public-key",
        }),
      );
    } else if (
      !comparisons.some(
        (comparison) =>
          comparison.kind === "key-object" && comparison.left === key.id,
      )
    ) {
      out.push(finding("MATCH.KEY_UNMATCHED", [ref]));
    }
  }
  return out;
}
