// SPDX-License-Identifier: Apache-2.0
/**
 * Rules: small functions that turn the analysis into findings (2.3, step 7).
 * Signatures and edges follow S-04-4, missing issuers S-04-6, bundles
 * S-04-12, the Vault cross-check S-04-7.
 */
import {
  findingDefinition,
  type Finding,
  type FindingCode,
} from "../findings/catalog.ts";
import type { FindingRef } from "../findings/types.ts";
import type { ObjectId } from "../model/ids.ts";
import type { Fragment, InputInfo } from "../model/inputs.ts";
import type {
  CertificateObject,
  InventoryObject,
  RelativeDistinguishedNameValue,
} from "../model/objects.ts";
import { oidName } from "../oid/oids.ts";
import { accepted, type Analysis } from "./graph.ts";

function finding(
  code: FindingCode,
  refs: readonly FindingRef[],
  params: Readonly<Record<string, string | number>> = {},
): Finding {
  return { code, severity: findingDefinition(code).severity, refs, params };
}

const isCertificate = (
  object: InventoryObject | undefined,
): object is CertificateObject =>
  object?.kind === "certificate" && "validity" in object;

function algorithmOf(object: InventoryObject | undefined): string {
  if (object === undefined || !("signatureAlgorithm" in object)) {
    return "";
  }
  return (
    object.signatureAlgorithm.name ?? oidName(object.signatureAlgorithm.oid)
  );
}

/** String types of the first differing attribute, for NAME_ENCODING_DIFFERS. */
function stringTypes(
  child: CertificateObject,
  issuer: CertificateObject,
): { childType: string; issuerType: string } {
  const a = child.issuer.rdns.flat();
  const b = issuer.subject.rdns.flat();
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const x: RelativeDistinguishedNameValue | undefined = a[index];
    const y: RelativeDistinguishedNameValue | undefined = b[index];
    if (x?.stringType !== y?.stringType || x?.value !== y?.value) {
      return {
        childType: x?.stringType ?? "",
        issuerType: y?.stringType ?? "",
      };
    }
  }
  return { childType: "", issuerType: "" };
}

export interface RuleInput {
  readonly analysis: Analysis;
  readonly objects: readonly InventoryObject[];
  readonly inputs: readonly InputInfo[];
  readonly fragments: readonly Fragment[];
}

function objectOf(fragment: Fragment): ObjectId | null {
  return fragment.result.ok && "objectId" in fragment.result
    ? fragment.result.objectId
    : null;
}

export function analysisFindings({
  analysis,
  objects,
  inputs,
  fragments,
}: RuleInput): Finding[] {
  const out: Finding[] = [];
  const byId = new Map(objects.map((object) => [object.id, object]));
  const certificateOf = (id: ObjectId): CertificateObject | undefined => {
    const object = byId.get(id);
    return isCertificate(object) ? object : undefined;
  };

  // Signatures and edges (S-04-4).
  const children = [...new Set(analysis.issuerEdges.map((edge) => edge.child))];
  for (const child of children) {
    const edges = analysis.issuerEdges.filter((edge) => edge.child === child);
    const good = edges.filter((edge) => accepted(edge.signature));
    const role = analysis.roles.get(child);
    if (good.length === 0 && (role === "root" || role === "self-signed-leaf")) {
      // A self-signed certificate needs no issuer; same-named others are no error.
      continue;
    }
    if (good.length === 0) {
      for (const edge of edges) {
        out.push(
          finding(
            "SIG.INVALID",
            [{ kind: "edge", from: edge.child, to: edge.issuer }],
            {
              algorithm: algorithmOf(byId.get(child)),
            },
          ),
        );
      }
      continue;
    }
    for (const edge of good) {
      const ref: FindingRef = {
        kind: "edge",
        from: edge.child,
        to: edge.issuer,
      };
      const childCert = certificateOf(edge.child);
      const issuerCert = certificateOf(edge.issuer);
      if (childCert === undefined || issuerCert === undefined) {
        continue;
      }
      if (edge.signature.status === "unsupported") {
        out.push(
          finding("SIG.UNSUPPORTED", [ref], {
            algorithm: algorithmOf(childCert),
            reason: edge.signature.reason,
          }),
        );
      }
      if (edge.checks.name === "mismatch") {
        out.push(
          finding("CHAIN.NAME_MISMATCH", [ref], {
            issuerName: childCert.issuer.display,
            subjectName: issuerCert.subject.display,
          }),
        );
      } else if (edge.checks.name === "match-encoding-differs") {
        out.push(
          finding(
            "CHAIN.NAME_ENCODING_DIFFERS",
            [ref],
            stringTypes(childCert, issuerCert),
          ),
        );
      }
      if (edge.checks.keyId === "mismatch") {
        out.push(
          finding("CHAIN.KEY_ID_MISMATCH", [ref], {
            aki: childCert.summary.aki?.keyId ?? "",
            ski: issuerCert.summary.ski ?? "",
          }),
        );
      }
    }
  }

  // Self-signatures and CSR signatures.
  for (const [id, result] of analysis.selfSignatures) {
    const role = analysis.roles.get(id);
    const ref: FindingRef = { kind: "object", id };
    if (
      result.status === "invalid" &&
      (role === "root" || role === "self-signed-leaf")
    ) {
      out.push(
        finding("SIG.SELF_INVALID", [ref], {
          algorithm: algorithmOf(byId.get(id)),
        }),
      );
    } else if (result.status === "unsupported" && role !== "intermediate") {
      out.push(
        finding("SIG.UNSUPPORTED", [ref], {
          algorithm: algorithmOf(byId.get(id)),
          reason: result.reason,
        }),
      );
    }
  }
  for (const [id, result] of analysis.csrSignatures) {
    const ref: FindingRef = { kind: "object", id };
    if (result.status === "invalid") {
      out.push(
        finding("SIG.CSR_INVALID", [ref], {
          algorithm: algorithmOf(byId.get(id)),
        }),
      );
    } else if (result.status === "unsupported") {
      out.push(
        finding("SIG.UNSUPPORTED", [ref], {
          algorithm: algorithmOf(byId.get(id)),
          reason: result.reason,
        }),
      );
    }
  }

  // Missing issuers (S-04-6): only when no certificate was even a candidate.
  for (const placeholder of analysis.placeholders) {
    if (!placeholder.noCandidates) {
      continue;
    }
    const child = certificateOf(placeholder.child);
    if (child === undefined) {
      continue;
    }
    const code: FindingCode =
      analysis.roles.get(child.id) === "intermediate"
        ? "CHAIN.ROOT_MISSING"
        : "CHAIN.ISSUER_MISSING";
    out.push(
      finding(code, [{ kind: "edge", from: child.id, to: placeholder.id }], {
        expectedSubject: child.issuer.display,
        aki: child.summary.aki?.keyId ?? "",
        aia: child.summary.aiaCaIssuers[0] ?? "",
      }),
    );
  }

  // Paths.
  for (const [start, paths] of analysis.pathsByStart) {
    if (paths.length > 1) {
      out.push(
        finding("CHAIN.MULTIPLE_PATHS", [{ kind: "object", id: start }], {
          count: paths.length,
        }),
      );
    }
  }
  for (const cycle of analysis.cycles) {
    out.push(
      finding(
        "CHAIN.CYCLE",
        cycle.map((id): FindingRef => ({ kind: "object", id })),
        { length: cycle.length },
      ),
    );
  }

  // Bundles (S-04-12).
  const accepted_ = new Map<ObjectId, Set<ObjectId>>();
  for (const edge of analysis.issuerEdges) {
    if (accepted(edge.signature)) {
      const set = accepted_.get(edge.child) ?? new Set<ObjectId>();
      set.add(edge.issuer);
      accepted_.set(edge.child, set);
    }
  }
  const sequences = new Map<string, Fragment[]>();
  for (const fragment of fragments) {
    if (fragment.sequence === undefined) {
      continue;
    }
    const list = sequences.get(fragment.sequence.id) ?? [];
    list.push(fragment);
    sequences.set(fragment.sequence.id, list);
  }
  for (const list of sequences.values()) {
    const ordered = [...list].sort(
      (a, b) => (a.sequence?.index ?? 0) - (b.sequence?.index ?? 0),
    );
    // Certificates of the sequence with their object ids.
    const certificates = ordered.flatMap((fragment) => {
      const id = objectOf(fragment);
      return id !== null && certificateOf(id) !== undefined
        ? [{ fragment, id }]
        : [];
    });
    const isPkcs7 = ordered.some(
      (fragment) => fragment.location.kind === "pkcs7-entry",
    );
    if (!isPkcs7) {
      let reported = false;
      certificates.forEach(({ fragment, id }, index) => {
        const issuers = accepted_.get(id) ?? new Set<ObjectId>();
        const earlier = certificates
          .slice(0, index)
          .find((other) => other.id !== id && issuers.has(other.id));
        if (!reported && earlier !== undefined) {
          reported = true;
          out.push(
            finding("CHAIN.ORDER", [{ kind: "fragment", id: fragment.id }], {
              issuerAt: earlier.fragment.id,
            }),
          );
        }
      });
    }
    const leaves = certificates
      .map(({ id }) => id)
      .filter((id) => {
        const role = analysis.roles.get(id);
        return role === "leaf" || role === "self-signed-leaf";
      });
    if (leaves.length > 0) {
      const onPaths = new Set<string>();
      for (const leaf of leaves) {
        for (const path of analysis.pathsByStart.get(leaf) ?? []) {
          for (const node of path.nodes) {
            onPaths.add(node);
          }
        }
      }
      const seen = new Set<string>();
      for (const { fragment, id } of certificates) {
        if (!onPaths.has(id) && !seen.has(id)) {
          seen.add(id);
          out.push(
            finding("CHAIN.UNRELATED_IN_BUNDLE", [
              { kind: "fragment", id: fragment.id },
            ]),
          );
        }
      }
    }
  }

  // Vault cross-check (S-04-7).
  for (const input of inputs) {
    if (input.container !== "vault-json" && input.container !== "vault-table") {
      continue;
    }
    const own = fragments.filter((fragment) => fragment.inputId === input.id);
    const withRole = (role: string) =>
      own
        .filter(
          (fragment) =>
            "vaultRole" in fragment.location &&
            fragment.location.vaultRole === role,
        )
        .map(objectOf)
        .filter(
          (id): id is ObjectId =>
            id !== null && certificateOf(id) !== undefined,
        );
    const leaf = withRole("certificate").find((id) => {
      const role = analysis.roles.get(id);
      return role === "leaf" || role === "self-signed-leaf";
    });
    const issuingCa = withRole("issuing_ca")[0];
    if (leaf === undefined || issuingCa === undefined) {
      continue;
    }
    const signed = analysis.issuerEdges.some(
      (edge) =>
        edge.child === leaf &&
        edge.issuer === issuingCa &&
        edge.signature.status === "valid",
    );
    if (!signed) {
      out.push(
        finding("VAULT.ISSUING_CA_NOT_ISSUER", [
          { kind: "edge", from: leaf, to: issuingCa },
        ]),
      );
    }
  }
  return out;
}
