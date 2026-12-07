// SPDX-License-Identifier: Apache-2.0
import { Fields } from "./Fields.tsx";
import { UnsafeText } from "./UnsafeText.tsx";

export interface Rdn {
  /** Short name such as CN, or the OID if there is none. */
  readonly type: string;
  readonly value: string;
}

/**
 * A distinguished name broken into its RDNs, in the order of the
 * certificate. Values are untrusted and pass through UnsafeText.
 */
export function DistinguishedName({ rdns }: { readonly rdns: readonly Rdn[] }) {
  return (
    <Fields
      fields={rdns.map((rdn) => ({
        label: rdn.type,
        monoLabel: true,
        value: <UnsafeText value={rdn.value} />,
      }))}
    />
  );
}
