// SPDX-License-Identifier: Apache-2.0
/** Writes one corpus case: its input files and a case.json. */
import { createHash } from "node:crypto";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { certificateAlgorithmFindings } from "./algorithm-findings.ts";
import { corpusRoot, repositoryRoot } from "./paths.ts";

export interface ExpectedFragment {
  readonly ref: string;
  readonly type: string;
  readonly role?: string;
  readonly repairs?: readonly string[];
}

export interface CaseSpec {
  /** Path below corpus/, e.g. `algorithms/ec-p256`. */
  readonly path: string;
  readonly description: string;
  readonly generator: string;
  readonly validationTime: string;
  /** Precautionary algorithm checks (S-09-3); off when missing. */
  readonly precautionary?: boolean;
  readonly files: Readonly<Record<string, string | Uint8Array>>;
  readonly containers: readonly string[];
  readonly objects: { certificate?: number; csr?: number; privateKey?: number };
  readonly fragments: readonly ExpectedFragment[];
  readonly findings?: readonly {
    readonly code: string;
    readonly ref?: string;
  }[];
  readonly crossCheck?: string;
  /** Own structure (analysis.ts): alias → object id. */
  readonly aliases?: Readonly<Record<string, string>>;
  readonly paths?: readonly (readonly string[])[];
  readonly preferred?: readonly (readonly string[])[];
  /** Links to check with openssl verify beyond the paths (child, issuer). */
  readonly edges?: readonly (readonly [string, string])[];
}

export function writeCase(spec: CaseSpec): void {
  const directory = join(corpusRoot, spec.path);
  rmSync(directory, { recursive: true, force: true });
  mkdirSync(directory, { recursive: true });
  for (const [file, content] of Object.entries(spec.files)) {
    writeFileSync(join(directory, file), content);
  }
  const depth = spec.path.split("/").length;
  const definition = {
    $schema: `${"../".repeat(depth)}case.schema.json`,
    description: spec.description,
    inputs: Object.keys(spec.files),
    validationTime: spec.validationTime,
    ...(spec.precautionary === undefined
      ? {}
      : { precautionary: spec.precautionary }),
    generator: spec.generator,
    ...(spec.crossCheck === undefined ? {} : { crossCheck: spec.crossCheck }),
    ...(spec.aliases === undefined ? {} : { aliases: spec.aliases }),
    expect: {
      containers: [...spec.containers].sort(),
      objects: spec.objects,
      fragments: spec.fragments,
      ...(spec.paths === undefined ? {} : { paths: spec.paths }),
      ...(spec.preferred === undefined ? {} : { preferred: spec.preferred }),
      ...(spec.edges === undefined
        ? {}
        : {
            // crosscheck fills in what openssl verify says.
            edges: spec.edges.map(([child, issuer]) => ({
              child,
              issuer,
              openssl: "pending",
            })),
          }),
      findings: [
        ...(spec.findings ?? []),
        ...certificateAlgorithmFindings(spec.files, spec.aliases),
      ],
    },
  };
  writeFileSync(
    join(directory, "case.json"),
    `${JSON.stringify(definition, null, 2)}\n`,
  );
  console.log(`wrote ${relative(repositoryRoot, directory)}`);
}

/** The object id the engine gives a certificate or CSR: `sha256:<hex>`. */
export function objectId(der: Uint8Array): string {
  return `sha256:${createHash("sha256").update(der).digest("hex")}`;
}

/** Fragments of a PEM file whose blocks have the given types, in order. */
export function pemFragments(
  file: string,
  ...types: readonly string[]
): ExpectedFragment[] {
  return types.map((type, index) => ({
    ref: `${file}:pem[${String(index)}]`,
    type,
  }));
}
