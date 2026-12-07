// SPDX-License-Identifier: Apache-2.0
/**
 * What the views read from the chain graph (S-04-13): roles, the signature
 * state of an object, its issuer candidates with their checks, and whether a
 * certificate lies on any leaf's path.
 */
import type {
  GraphNode,
  IssuerChecks,
  ObjectId,
  Role as GraphRole,
  SignatureStatus,
  Snapshot,
} from "@pki-inspector/core";
import type { Role } from "../../components/icons/RoleIcon.tsx";
import type { MessageKey } from "../../i18n/messages.en.ts";

type ObjectNode = Extract<GraphNode, { kind: "object" }>;
type PlaceholderNode = Extract<GraphNode, { kind: "placeholder" }>;

export function graphNode(
  snapshot: Snapshot,
  id: string,
): ObjectNode | undefined {
  return snapshot.graph.nodes.find(
    (node): node is ObjectNode =>
      node.kind === "object" && node.objectId === id,
  );
}

export const roleLabelKey: Readonly<Record<GraphRole, MessageKey>> = {
  root: "role.root",
  intermediate: "role.intermediate",
  leaf: "role.leaf",
  "self-signed-leaf": "role.selfSignedLeaf",
  csr: "role.csr",
  "private-key": "role.key",
};

/** The symbol of a graph role. */
export function roleIcon(role: GraphRole): Role {
  switch (role) {
    case "self-signed-leaf":
      return "leaf";
    case "private-key":
      return "key";
    default:
      return role;
  }
}

export type SignatureState =
  "valid" | "invalid" | "unsupported" | "issuer-missing";

export interface IssuerRow {
  readonly issuer: ObjectId | null;
  readonly placeholder?: PlaceholderNode;
  readonly checks: IssuerChecks;
}

/** Issuer candidates of a certificate, the accepted ones first. */
export function issuerRows(snapshot: Snapshot, id: ObjectId): IssuerRow[] {
  const rows: IssuerRow[] = [];
  for (const edge of snapshot.graph.edges) {
    if (edge.kind !== "issued-by" || edge.from !== id) {
      continue;
    }
    const placeholder = snapshot.graph.nodes.find(
      (node): node is PlaceholderNode =>
        node.kind === "placeholder" && node.id === edge.to,
    );
    rows.push(
      placeholder === undefined
        ? { issuer: edge.to as ObjectId, checks: edge.checks }
        : { issuer: null, placeholder, checks: edge.checks },
    );
  }
  const rank = (status: SignatureStatus) =>
    status === "valid"
      ? 0
      : status === "unsupported"
        ? 1
        : status === "invalid"
          ? 2
          : 3;
  return rows.sort(
    (a, b) => rank(a.checks.signature) - rank(b.checks.signature),
  );
}

/** Signature state of a certificate or CSR, for the badge in the details. */
export function signatureState(
  snapshot: Snapshot,
  id: ObjectId,
): SignatureState | null {
  const node = graphNode(snapshot, id);
  if (node === undefined || node.role === "private-key") {
    return null;
  }
  if (node.role === "csr") {
    const csrFinding = snapshot.findings.find(
      (finding) =>
        (finding.code === "SIG.CSR_INVALID" ||
          finding.code === "SIG.UNSUPPORTED") &&
        finding.refs.some((ref) => ref.kind === "object" && ref.id === id),
    );
    return csrFinding === undefined
      ? "valid"
      : csrFinding.code === "SIG.CSR_INVALID"
        ? "invalid"
        : "unsupported";
  }
  if (
    node.selfSignature !== undefined &&
    (node.role === "root" || node.role === "self-signed-leaf")
  ) {
    return node.selfSignature === "valid"
      ? "valid"
      : node.selfSignature === "unsupported"
        ? "unsupported"
        : "invalid";
  }
  const rows = issuerRows(snapshot, id);
  if (
    rows.some((row) => row.issuer !== null && row.checks.signature === "valid")
  ) {
    return "valid";
  }
  if (
    rows.some(
      (row) => row.issuer !== null && row.checks.signature === "unsupported",
    )
  ) {
    return "unsupported";
  }
  if (rows.some((row) => row.issuer !== null)) {
    return "invalid";
  }
  return "issuer-missing";
}

/** True for a CA certificate that lies on no leaf's path (mockup 06). */
export function inNoPath(snapshot: Snapshot, id: ObjectId): boolean {
  const node = graphNode(snapshot, id);
  if (
    node === undefined ||
    (node.role !== "intermediate" && node.role !== "root")
  ) {
    return false;
  }
  return !snapshot.graph.paths.some((path) => {
    const start = path.nodes[0];
    const startRole =
      start === undefined ? undefined : graphNode(snapshot, start)?.role;
    return (
      start !== id &&
      (startRole === "leaf" || startRole === "self-signed-leaf") &&
      path.nodes.includes(id)
    );
  });
}
