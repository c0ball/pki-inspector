// SPDX-License-Identifier: Apache-2.0
/**
 * PKCS#7 / CMS as a container (architecture 2.1, step 5; U9): the
 * certificates of a SignedData become fragments of their own. CRLs and
 * signed content are reported, not read (INPUT.PKCS7_EXTRA_CONTENT).
 *
 * ContentInfo ::= SEQUENCE { contentType OID, content [0] EXPLICIT ANY }
 * SignedData  ::= SEQUENCE { version, digestAlgorithms SET,
 *                            encapContentInfo SEQUENCE,
 *                            certificates [0] IMPLICIT SET OF ... OPTIONAL,
 *                            crls [1] IMPLICIT SET OF ... OPTIONAL,
 *                            signerInfos SET }
 */
import {
  type DerNode,
  UNIVERSAL,
  encoding,
  isContext,
  isUniversal,
} from "./der.ts";
import { OID } from "./sniff.ts";

export type Pkcs7Extra = "crl" | "signed-data";

export type Pkcs7Content =
  | {
      readonly ok: true;
      /** DER of each certificate entry, in the order of the SET. */
      readonly certificates: readonly Uint8Array[];
      readonly extra: readonly Pkcs7Extra[];
    }
  | { readonly ok: false };

export function readPkcs7(
  bytes: Uint8Array,
  root: DerNode,
  contentType: string,
): Pkcs7Content {
  if (contentType !== OID.pkcs7SignedData) {
    return { ok: false };
  }
  const explicit = root.children[1];
  const signedData = explicit?.children[0];
  if (!isContext(explicit, 0) || !isUniversal(signedData, UNIVERSAL.SEQUENCE)) {
    return { ok: false };
  }
  const [, , encapContentInfo, ...rest] = signedData.children;
  if (!isUniversal(encapContentInfo, UNIVERSAL.SEQUENCE)) {
    return { ok: false };
  }
  const certificates = rest.find((node) => isContext(node, 0));
  const crls = rest.find((node) => isContext(node, 1));
  const signerInfos = rest.find((node: DerNode) =>
    isUniversal(node, UNIVERSAL.SET),
  );

  const extra: Pkcs7Extra[] = [];
  if (crls !== undefined && crls.children.length > 0) {
    extra.push("crl");
  }
  // An empty eContent ([0] with a zero-length OCTET STRING, as some
  // libraries write it) is no content, like a missing one.
  const eContent = encapContentInfo.children.find((node) => isContext(node, 0));
  const hasContent =
    eContent?.children.some((node) => node.contentEnd > node.contentStart) ===
    true;
  if (hasContent || (signerInfos?.children.length ?? 0) > 0) {
    extra.push("signed-data");
  }
  return {
    ok: true,
    certificates: (certificates?.children ?? [])
      .filter((node) => isUniversal(node, UNIVERSAL.SEQUENCE))
      .map((node) => encoding(bytes, node)),
    extra,
  };
}
