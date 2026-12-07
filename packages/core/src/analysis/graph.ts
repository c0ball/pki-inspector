// SPDX-License-Identifier: Apache-2.0
/**
 * The chain graph (E6, S-04-4, S-04-5, S-04-11): issuer candidates by name or
 * AKI/SKI, signatures per edge, roles, placeholders for missing issuers, all
 * paths with a preferred one, and same-key edges between keys or CSRs and
 * certificates.
 */
import type { CryptoBackend } from "../crypto/types.ts";
import type {
  ChainPath,
  Graph,
  GraphEdge,
  GraphNode,
  IssuerChecks,
  Role,
  SignatureStatus,
} from "../model/graph.ts";
import type { ObjectId, PlaceholderId } from "../model/ids.ts";
import type {
  CertificateObject,
  CsrObject,
  InventoryObject,
  PrivateKeyObject,
} from "../model/objects.ts";
import { compareNames } from "./names.ts";
import {
  type SignatureResult,
  type SigningKey,
  verifySignature,
} from "./signature.ts";
import { validityAt } from "./validity.ts";

export const MAX_PATH_DEPTH = 10;

/** Signature results by `<signed object id>|<SPKI SHA-256 of the key>`. */
export type SignatureCache = Map<string, SignatureResult>;

export interface IssuerEdge {
  readonly child: ObjectId;
  readonly issuer: ObjectId;
  readonly checks: IssuerChecks;
  readonly signature: SignatureResult;
}

export interface PlaceholderInfo {
  readonly id: PlaceholderId;
  readonly child: ObjectId;
  /** True when no certificate in the inventory was even a candidate. */
  readonly noCandidates: boolean;
}

export interface Analysis {
  readonly graph: Graph;
  readonly roles: ReadonlyMap<ObjectId, Role>;
  readonly issuerEdges: readonly IssuerEdge[];
  readonly selfSignatures: ReadonlyMap<ObjectId, SignatureResult>;
  readonly csrSignatures: ReadonlyMap<ObjectId, SignatureResult>;
  readonly placeholders: readonly PlaceholderInfo[];
  /** Paths grouped by their start object. */
  readonly pathsByStart: ReadonlyMap<ObjectId, readonly ChainPath[]>;
  readonly cycles: readonly (readonly ObjectId[])[];
}

const isCertificate = (object: InventoryObject): object is CertificateObject =>
  object.kind === "certificate" && "validity" in object;
const isCsr = (object: InventoryObject): object is CsrObject =>
  object.kind === "csr" && "signed" in object;
const isKey = (object: InventoryObject): object is PrivateKeyObject =>
  object.kind === "private-key";

function signingKey(object: CertificateObject | CsrObject): SigningKey {
  return {
    info: object.publicKey,
    spki: object.der.subarray(object.signed.spki.start, object.signed.spki.end),
  };
}

/** Accepted for paths: valid, or not checkable in this version (S-04-11). */
export const accepted = (result: SignatureResult): boolean =>
  result.status === "valid" || result.status === "unsupported";

function statusOf(result: SignatureResult): SignatureStatus {
  return result.status;
}

/** Issuer equals subject; an empty name only counts when the bytes are equal. */
const selfIssued = (certificate: CertificateObject): boolean => {
  const match = compareNames(certificate.issuer, certificate.subject);
  return certificate.subject.normalized === ""
    ? match === "match"
    : match !== "mismatch";
};

const isCa = (certificate: CertificateObject): boolean =>
  certificate.summary.isCA === true ||
  // Old self-signed roots (v1) carry no Basic Constraints (S-04-5).
  (certificate.version === 1 && certificate.extensions.length === 0);

export async function analyseGraph(
  objects: readonly InventoryObject[],
  crypto: CryptoBackend,
  cache: SignatureCache,
  time: string,
  digest: (text: string) => Promise<string>,
): Promise<Analysis> {
  const certificates = objects.filter(isCertificate);
  const byId = new Map(
    certificates.map((certificate) => [certificate.id, certificate]),
  );

  async function verify(
    signed: CertificateObject | CsrObject,
    by: CertificateObject | CsrObject,
  ): Promise<SignatureResult> {
    const key = `${signed.id}|${by.publicKey.spkiSha256}`;
    const cached = cache.get(key);
    if (cached !== undefined) {
      return cached;
    }
    const result = await verifySignature(crypto, signed, signingKey(by));
    cache.set(key, result);
    return result;
  }

  // Issuer candidates by name or AKI = SKI (E6).
  const issuerEdges: IssuerEdge[] = [];
  const candidateCount = new Map<ObjectId, number>();
  for (const child of certificates) {
    let count = 0;
    for (const issuer of certificates) {
      if (issuer.id === child.id) {
        continue;
      }
      const name =
        issuer.subject.normalized === ""
          ? "mismatch"
          : compareNames(child.issuer, issuer.subject);
      const aki = child.summary.aki?.keyId ?? null;
      const ski = issuer.summary.ski;
      const keyId =
        aki === null || ski === null
          ? "not-applicable"
          : aki === ski
            ? "match"
            : "mismatch";
      if (name === "mismatch" && keyId !== "match") {
        continue;
      }
      count += 1;
      const signature = await verify(child, issuer);
      issuerEdges.push({
        child: child.id,
        issuer: issuer.id,
        checks: { name, keyId, signature: statusOf(signature) },
        signature,
      });
    }
    candidateCount.set(child.id, count);
  }

  const selfSignatures = new Map<ObjectId, SignatureResult>();
  for (const certificate of certificates) {
    if (selfIssued(certificate)) {
      selfSignatures.set(
        certificate.id,
        await verify(certificate, certificate),
      );
    }
  }
  const csrSignatures = new Map<ObjectId, SignatureResult>();
  for (const csr of objects.filter(isCsr)) {
    csrSignatures.set(csr.id, await verify(csr, csr));
  }

  const acceptedIssuers = new Map<ObjectId, ObjectId[]>();
  for (const edge of issuerEdges) {
    if (accepted(edge.signature)) {
      acceptedIssuers.set(edge.child, [
        ...(acceptedIssuers.get(edge.child) ?? []),
        edge.issuer,
      ]);
    }
  }

  // Roles (S-04-5).
  const roles = new Map<ObjectId, Role>();
  for (const certificate of certificates) {
    const self = selfSignatures.get(certificate.id);
    const otherIssuer = (acceptedIssuers.get(certificate.id) ?? []).length > 0;
    let role: Role;
    if (self !== undefined) {
      if (!isCa(certificate)) {
        role = "self-signed-leaf";
      } else if (accepted(self) || !otherIssuer) {
        role = "root";
      } else {
        role = "intermediate"; // key rollover: signed by another CA
      }
    } else {
      role = certificate.summary.isCA === true ? "intermediate" : "leaf";
    }
    roles.set(certificate.id, role);
  }
  for (const object of objects) {
    if (isCsr(object) || object.kind === "csr") {
      roles.set(object.id, "csr");
    } else if (isKey(object)) {
      roles.set(object.id, "private-key");
    }
  }

  // Placeholders for missing issuers.
  const placeholders: PlaceholderInfo[] = [];
  const placeholderNodes = new Map<PlaceholderId, GraphNode>();
  const placeholderOf = new Map<ObjectId, PlaceholderId>();
  for (const certificate of certificates) {
    const role = roles.get(certificate.id);
    const isTop = role === "root" || role === "self-signed-leaf";
    if (isTop || (acceptedIssuers.get(certificate.id) ?? []).length > 0) {
      continue;
    }
    const aki = certificate.summary.aki?.keyId ?? null;
    const id =
      `missing:${aki ?? (await digest(certificate.issuer.normalized))}` as PlaceholderId;
    placeholderOf.set(certificate.id, id);
    placeholders.push({
      id,
      child: certificate.id,
      noCandidates: (candidateCount.get(certificate.id) ?? 0) === 0,
    });
    if (!placeholderNodes.has(id)) {
      placeholderNodes.set(id, {
        kind: "placeholder",
        id,
        expectedSubject: certificate.issuer.display,
        expectedKeyId: aki,
        aiaCaIssuers: certificate.summary.aiaCaIssuers,
      });
    }
  }

  // Paths (S-04-11).
  const issuedSomething = new Set(
    issuerEdges
      .filter((edge) => accepted(edge.signature))
      .map((edge) => edge.issuer),
  );
  const starts = certificates
    .filter((certificate) => {
      const role = roles.get(certificate.id);
      return (
        role === "leaf" ||
        role === "self-signed-leaf" ||
        !issuedSomething.has(certificate.id)
      );
    })
    .map((certificate) => certificate.id)
    .sort();
  const pathsByStart = new Map<ObjectId, ChainPath[]>();
  const cycleKeys = new Set<string>();
  const cycles: ObjectId[][] = [];
  for (const start of starts) {
    const found: {
      nodes: (ObjectId | PlaceholderId)[];
      end: ChainPath["end"];
    }[] = [];
    const walk = (trail: ObjectId[]): void => {
      const current = trail.at(-1);
      if (current === undefined) {
        return;
      }
      const role = roles.get(current);
      if (role === "root" || role === "self-signed-leaf") {
        found.push({ nodes: [...trail], end: "root" });
        return;
      }
      const placeholder = placeholderOf.get(current);
      if (placeholder !== undefined) {
        found.push({ nodes: [...trail, placeholder], end: "placeholder" });
        return;
      }
      if (trail.length >= MAX_PATH_DEPTH) {
        found.push({ nodes: [...trail], end: "depth-limit" });
        return;
      }
      for (const next of [...(acceptedIssuers.get(current) ?? [])].sort()) {
        const seen = trail.indexOf(next);
        if (seen >= 0) {
          const loop = trail.slice(seen);
          const key = [...loop].sort().join(" ");
          if (!cycleKeys.has(key)) {
            cycleKeys.add(key);
            cycles.push(loop);
          }
          found.push({ nodes: [...trail, next], end: "cycle" });
          continue;
        }
        walk([...trail, next]);
      }
    };
    walk([start]);
    const score = (path: (typeof found)[number]) => {
      const objectsOnPath = path.nodes.filter((node): node is ObjectId =>
        byId.has(node as ObjectId),
      );
      const allChecked = objectsOnPath.every((node, index) => {
        const next = objectsOnPath[index + 1];
        if (next === undefined) {
          return true;
        }
        const edge = issuerEdges.find(
          (entry) => entry.child === node && entry.issuer === next,
        );
        return edge?.signature.status === "valid";
      });
      const last = objectsOnPath.at(-1);
      const top = last === undefined ? undefined : byId.get(last);
      return {
        rootInInventory: path.end === "root" ? 0 : 1,
        allChecked: allChecked ? 0 : 1,
        length: path.nodes.length,
        topExpiry: top === undefined ? 0 : -Date.parse(top.validity.notAfter),
        ids: path.nodes.join(" "),
      };
    };
    const ranked = [...found].sort((a, b) => {
      const x = score(a);
      const y = score(b);
      return (
        x.rootInInventory - y.rootInInventory ||
        x.allChecked - y.allChecked ||
        x.length - y.length ||
        x.topExpiry - y.topExpiry ||
        x.ids.localeCompare(y.ids)
      );
    });
    pathsByStart.set(
      start,
      ranked.map((path, index) => ({
        nodes: path.nodes,
        end: path.end,
        preferred: index === 0,
      })),
    );
  }

  // Same-key edges: keys and CSRs with the public key of a certificate.
  const edges: GraphEdge[] = issuerEdges.map((edge) => ({
    kind: "issued-by",
    from: edge.child,
    to: edge.issuer,
    checks: edge.checks,
  }));
  for (const placeholder of placeholders) {
    edges.push({
      kind: "issued-by",
      from: placeholder.child,
      to: placeholder.id,
      checks: {
        name: "match",
        keyId: "not-applicable",
        signature: "not-checked",
      },
    });
  }
  for (const object of objects) {
    const spki = isKey(object)
      ? object.publicKey?.spkiSha256
      : isCsr(object)
        ? object.publicKey.spkiSha256
        : undefined;
    if (spki === undefined) {
      continue;
    }
    for (const certificate of certificates) {
      if (certificate.publicKey.spkiSha256 === spki) {
        edges.push({ kind: "same-key", from: object.id, to: certificate.id });
      }
    }
  }

  const nodes: GraphNode[] = objects.map((object): GraphNode => {
    const role =
      roles.get(object.id) ?? (object.kind === "csr" ? "csr" : "leaf");
    if (!isCertificate(object)) {
      return { kind: "object", objectId: object.id, role, validity: null };
    }
    const validity = validityAt(
      object.validity.notBefore,
      object.validity.notAfter,
      time,
    ).state;
    const self = selfSignatures.get(object.id);
    return {
      kind: "object",
      objectId: object.id,
      role,
      validity: validity === "expiring" ? "expiring" : validity,
      ...(self === undefined ? {} : { selfSignature: statusOf(self) }),
    };
  });

  return {
    graph: {
      nodes: [...nodes, ...placeholderNodes.values()],
      edges,
      paths: [...pathsByStart.values()].flat(),
    },
    roles,
    issuerEdges,
    selfSignatures,
    csrSignatures,
    placeholders,
    pathsByStart,
    cycles,
  };
}
