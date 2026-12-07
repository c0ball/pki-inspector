// SPDX-License-Identifier: Apache-2.0
/**
 * View model of the chain (S-05-14): from the snapshot and an anchor object to
 * the spine of the preferred path, branches for the other paths, boxes beside
 * the nodes and a summary. Plain data; the chain panel only renders it.
 */
import type {
  ChainPath,
  GraphEdge,
  IssuerChecks,
  ObjectId,
  PlaceholderId,
  Snapshot,
} from "@pki-inspector/core";

export type NodeRef =
  | { readonly kind: "object"; readonly id: ObjectId }
  | { readonly kind: "placeholder"; readonly id: PlaceholderId };

/** An object beside a node that is not part of the path (S-05-11). */
export type Aside =
  | { readonly kind: "same-key"; readonly id: ObjectId }
  /** A CSR compared with this certificate although the keys differ (S-06-9). */
  | { readonly kind: "compared"; readonly id: ObjectId }
  | {
      readonly kind: "rejected";
      readonly id: ObjectId;
      /** The certificate this candidate did not sign. */
      readonly child: ObjectId;
      readonly reason: "signature-invalid" | "issuing-ca-not-issuer";
    };

/** The link between a node and the node above it. */
export interface Link {
  readonly child: ObjectId;
  readonly issuer: ObjectId | PlaceholderId;
  /** `null` for the link to a placeholder. */
  readonly checks: IssuerChecks | null;
}

export interface SpineModel {
  /** Top to bottom: root (or placeholder) first, the anchor last. */
  readonly nodes: readonly NodeRef[];
  /** `links[i]` joins `nodes[i + 1]` (child) to `nodes[i]` (issuer). */
  readonly links: readonly Link[];
  readonly end: ChainPath["end"];
  /** For a cycle: the object the path returns to, not drawn twice. */
  readonly cycleTo?: ObjectId;
}

export interface Branch extends SpineModel {
  /** Spine node the branch's lowest node issued ("also issues …"). */
  readonly issues: ObjectId;
  /** Spine node the branch runs into at the top ("joins at …"), if any. */
  readonly joins?: ObjectId | PlaceholderId;
  /** The link from `issues` up into the branch. */
  readonly entry: Link;
  /** The link from the branch's top node into `joins`. */
  readonly exit?: Link;
}

export type ChainSummaryEnd =
  "complete" | "root-missing" | "issuer-missing" | "cycle" | "depth-limit";

export type ChainView =
  | {
      readonly kind: "empty";
      readonly reason: "no-selection" | "no-certificate" | "unreadable";
    }
  | {
      readonly kind: "chain";
      /** The certificate whose paths are shown. */
      readonly anchor: ObjectId;
      readonly spine: SpineModel;
      readonly branches: readonly Branch[];
      /** Boxes beside each spine node, by node id. */
      readonly asides: ReadonlyMap<string, readonly Aside[]>;
      /** Certificates the anchor issued, if it is a CA (S-05-5). */
      readonly issued: readonly ObjectId[];
      readonly summary: {
        readonly paths: number;
        readonly end: ChainSummaryEnd;
      };
    };

type IssuedBy = Extract<GraphEdge, { kind: "issued-by" }>;

const accepted = (checks: IssuerChecks): boolean =>
  checks.signature === "valid" || checks.signature === "unsupported";

const key = (nodes: readonly string[]): string => nodes.join(" ");

/** The certificate whose chain a selection shows; `null` if none. */
function anchorOf(
  snapshot: Snapshot,
  selected: ObjectId,
): ObjectId | "unreadable" | null {
  const object = snapshot.objects.find((entry) => entry.id === selected);
  if (object === undefined) {
    return null;
  }
  if ("parseError" in object) {
    return "unreadable";
  }
  if (object.kind === "certificate") {
    return object.id;
  }
  // A CSR or a key: the chain of the certificate with the same key.
  const certificates = snapshot.graph.edges
    .filter(
      (edge): edge is Extract<GraphEdge, { kind: "same-key" }> =>
        edge.kind === "same-key" && edge.from === selected,
    )
    .map((edge) => edge.to)
    .sort();
  // A CSR compared by hand or by rule (S-06-2): its partner's chain.
  const compared = snapshot.comparisons.find(
    (comparison) =>
      comparison.kind === "csr-certificate" && comparison.left === selected,
  );
  return certificates[0] ?? compared?.right ?? null;
}

/**
 * Every distinct way up from `anchor`: the suffix of each path through it.
 * The one from a preferred path comes first; the rest keep the core's
 * ranking (S-04-11), in which the paths of a start arrive.
 */
function waysUp(snapshot: Snapshot, anchor: ObjectId): ChainPath[] {
  const found = new Map<string, ChainPath>();
  for (const path of snapshot.graph.paths) {
    const at = path.nodes.indexOf(anchor);
    if (at < 0) {
      continue;
    }
    const nodes = path.nodes.slice(at);
    const id = key(nodes);
    const known = found.get(id);
    if (known === undefined) {
      found.set(id, { nodes, end: path.end, preferred: path.preferred });
    } else if (path.preferred && !known.preferred) {
      found.set(id, { ...known, preferred: true });
    }
  }
  const ways = [...found.values()];
  return [
    ...ways.filter((way) => way.preferred).slice(0, 1),
    ...ways.filter(
      (way, index) =>
        !way.preferred || ways.findIndex((entry) => entry.preferred) !== index,
    ),
  ];
}

function linkOf(
  edges: readonly IssuedBy[],
  child: ObjectId,
  issuer: ObjectId | PlaceholderId,
): Link {
  const edge = edges.find(
    (entry) => entry.from === child && entry.to === issuer,
  );
  return {
    child,
    issuer,
    checks: issuer.startsWith("missing:") ? null : (edge?.checks ?? null),
  };
}

function nodeRef(id: ObjectId | PlaceholderId): NodeRef {
  return id.startsWith("missing:")
    ? { kind: "placeholder", id: id as PlaceholderId }
    : { kind: "object", id: id as ObjectId };
}

/** A path from bottom to top as spine data, top first. */
function spineOf(path: ChainPath, edges: readonly IssuedBy[]): SpineModel {
  let ids = [...path.nodes];
  let cycleTo: ObjectId | undefined;
  if (path.end === "cycle") {
    cycleTo = ids.pop() as ObjectId;
  }
  const links: Link[] = [];
  for (let index = 0; index + 1 < ids.length; index += 1) {
    links.push(
      linkOf(edges, ids[index] as ObjectId, ids[index + 1] as ObjectId),
    );
  }
  ids = ids.reverse();
  return {
    nodes: ids.map(nodeRef),
    links: links.reverse(),
    end: path.end,
    ...(cycleTo === undefined ? {} : { cycleTo }),
  };
}

/** The part of `path` that the spine does not show, as a branch. */
function branchOf(
  path: ChainPath,
  spinePath: ChainPath,
  edges: readonly IssuedBy[],
): Branch | null {
  const own = [...path.nodes];
  const main = spinePath.nodes;
  let prefix = 0;
  while (prefix < own.length && own[prefix] === main[prefix]) {
    prefix += 1;
  }
  if (prefix === 0 || prefix === own.length) {
    return null;
  }
  const onSpine = new Set<string>(main);
  let top = own.length;
  // A cycle's last node repeats an earlier one; it never joins.
  const limit = path.end === "cycle" ? own.length - 1 : own.length;
  for (let index = prefix; index < limit; index += 1) {
    if (onSpine.has(own[index] as string)) {
      top = index;
      break;
    }
  }
  const middle = own.slice(prefix, top === own.length ? limit : top);
  if (middle.length === 0) {
    return null;
  }
  const issues = own[prefix - 1] as ObjectId;
  const joins = top === own.length ? undefined : own[top];
  const branchPath: ChainPath = {
    nodes: middle,
    end: joins === undefined ? path.end : "root",
    preferred: false,
  };
  const repeated = own.at(-1);
  const spine = spineOf(
    path.end === "cycle" && joins === undefined && repeated !== undefined
      ? { ...branchPath, nodes: [...middle, repeated] }
      : branchPath,
    edges,
  );
  const lowest = middle[0] as ObjectId;
  const highest = middle[middle.length - 1] as ObjectId;
  return {
    ...spine,
    issues,
    entry: linkOf(edges, issues, lowest),
    ...(joins === undefined
      ? {}
      : { joins, exit: linkOf(edges, highest, joins) }),
  };
}

function summaryEnd(snapshot: Snapshot, path: ChainPath): ChainSummaryEnd {
  switch (path.end) {
    case "root":
      return "complete";
    case "cycle":
      return "cycle";
    case "depth-limit":
      return "depth-limit";
    case "placeholder": {
      const last = path.nodes[path.nodes.length - 2];
      const node = snapshot.graph.nodes.find(
        (entry) => entry.kind === "object" && entry.objectId === last,
      );
      return node?.kind === "object" && node.role === "intermediate"
        ? "root-missing"
        : "issuer-missing";
    }
  }
}

/** Boxes beside the spine nodes: same key, and rejected issuers. */
function asidesOf(
  snapshot: Snapshot,
  spine: SpineModel,
  edges: readonly IssuedBy[],
  shown: ReadonlySet<string>,
): Map<string, Aside[]> {
  const asides = new Map<string, Aside[]>();
  const add = (at: string, aside: Aside): void => {
    if (shown.has(aside.id)) {
      return;
    }
    const list = asides.get(at) ?? [];
    if (!list.some((entry) => entry.id === aside.id)) {
      list.push(aside);
      asides.set(at, list);
    }
  };
  spine.nodes.forEach((node, index) => {
    if (node.kind === "object") {
      for (const edge of snapshot.graph.edges) {
        if (edge.kind === "same-key" && edge.to === node.id) {
          add(node.id, { kind: "same-key", id: edge.from });
        }
      }
      for (const comparison of snapshot.comparisons) {
        if (
          comparison.kind === "csr-certificate" &&
          comparison.right === node.id &&
          comparison.sameKey === false
        ) {
          add(node.id, { kind: "compared", id: comparison.left });
        }
      }
    }
    // Rejected issuers stand beside the issuer that did sign (reference).
    const child = spine.nodes[index + 1];
    if (child?.kind !== "object") {
      return;
    }
    for (const finding of snapshot.findings) {
      if (finding.code !== "VAULT.ISSUING_CA_NOT_ISSUER") {
        continue;
      }
      for (const ref of finding.refs) {
        if (
          ref.kind === "edge" &&
          ref.from === child.id &&
          !ref.to.startsWith("missing:")
        ) {
          add(node.id, {
            kind: "rejected",
            id: ref.to as ObjectId,
            child: child.id,
            reason: "issuing-ca-not-issuer",
          });
        }
      }
    }
    for (const edge of edges) {
      if (
        edge.from === child.id &&
        edge.checks.signature === "invalid" &&
        !edge.to.startsWith("missing:")
      ) {
        add(node.id, {
          kind: "rejected",
          id: edge.to as ObjectId,
          child: child.id,
          reason: "signature-invalid",
        });
      }
    }
  });
  return asides;
}

export function chainView(
  snapshot: Snapshot,
  selected: ObjectId | null,
): ChainView {
  if (selected === null) {
    return { kind: "empty", reason: "no-selection" };
  }
  const anchor = anchorOf(snapshot, selected);
  if (anchor === "unreadable") {
    return { kind: "empty", reason: "unreadable" };
  }
  if (anchor === null) {
    const exists = snapshot.objects.some((object) => object.id === selected);
    return {
      kind: "empty",
      reason: exists ? "no-certificate" : "no-selection",
    };
  }
  const edges = snapshot.graph.edges.filter(
    (edge): edge is IssuedBy => edge.kind === "issued-by",
  );
  const ways = waysUp(snapshot, anchor);
  const preferred: ChainPath = ways[0] ?? {
    nodes: [anchor],
    end: "root",
    preferred: true,
  };
  const spine = spineOf(preferred, edges);
  const branches = ways
    .slice(1)
    .map((path) => branchOf(path, preferred, edges))
    .filter((branch): branch is Branch => branch !== null);
  const shown = new Set<string>([
    ...preferred.nodes,
    ...branches.flatMap((branch) => branch.nodes.map((node) => node.id)),
  ]);
  const issued = edges
    .filter(
      (edge) =>
        edge.to === anchor && edge.from !== anchor && accepted(edge.checks),
    )
    .map((edge) => edge.from)
    .sort();
  return {
    kind: "chain",
    anchor,
    spine,
    branches,
    asides: asidesOf(snapshot, spine, edges, shown),
    issued,
    summary: {
      paths: Math.max(ways.length, 1),
      end: summaryEnd(snapshot, preferred),
    },
  };
}

/**
 * Objects the chain shows as nodes or boxes; selecting one of them keeps the
 * anchor (S-05-7). The certificates in "Issues …" are links, not shown.
 */
export function shownObjects(view: ChainView): ReadonlySet<ObjectId> {
  if (view.kind !== "chain") {
    return new Set();
  }
  const ids = new Set<ObjectId>();
  for (const node of [
    ...view.spine.nodes,
    ...view.branches.flatMap((branch) => branch.nodes),
  ]) {
    if (node.kind === "object") {
      ids.add(node.id);
    }
  }
  for (const list of view.asides.values()) {
    for (const aside of list) {
      ids.add(aside.id);
    }
  }
  return ids;
}
