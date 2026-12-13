// SPDX-License-Identifier: Apache-2.0
/**
 * The ML-DSA parameter sets of FIPS 204 as plain data, without the library,
 * so the interface can show them without loading the signing code (S-10-6).
 * A test checks the sizes against @noble/post-quantum.
 */

/** What the interface shows of a parameter set (S-10-6). */
export interface MlDsaParameters {
  readonly name: "ML-DSA-44" | "ML-DSA-65" | "ML-DSA-87";
  /** NIST security category of FIPS 204. */
  readonly category: 2 | 3 | 5;
  /** Sizes in bytes. */
  readonly publicKey: number;
  readonly signature: number;
}

const PARAMETERS: Readonly<Record<string, MlDsaParameters>> = {
  "2.16.840.1.101.3.4.3.17": {
    name: "ML-DSA-44",
    category: 2,
    publicKey: 1312,
    signature: 2420,
  },
  "2.16.840.1.101.3.4.3.18": {
    name: "ML-DSA-65",
    category: 3,
    publicKey: 1952,
    signature: 3309,
  },
  "2.16.840.1.101.3.4.3.19": {
    name: "ML-DSA-87",
    category: 5,
    publicKey: 2592,
    signature: 4627,
  },
};

/** The parameter set of an ML-DSA OID, or undefined for any other OID. */
export function mlDsaParameters(oid: string): MlDsaParameters | undefined {
  return Object.hasOwn(PARAMETERS, oid) ? PARAMETERS[oid] : undefined;
}
