// SPDX-License-Identifier: Apache-2.0
import {
  existsSync,
  globSync,
  readFileSync,
  readdirSync,
  statSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Ajv2020 } from "ajv/dist/2020.js";

export const repositoryRoot = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../..",
);
export const corpusRoot = join(repositoryRoot, "corpus");
const localCorpusRoot = join(corpusRoot, "local");

/** A certificate as OpenSSL reads it (S-03-9). */
export interface OpensslCertificate {
  readonly sha256: string;
  readonly sha1: string;
  readonly serial: string;
  readonly subject: string;
  readonly issuer: string;
  readonly sans: readonly string[];
  readonly notBefore: string;
  readonly notAfter: string;
}

export interface CorpusCase {
  readonly description: string;
  readonly inputs: readonly string[];
  readonly validationTime: string;
  /** Precautionary algorithm checks (S-09-3); off when missing. */
  readonly precautionary?: boolean;
  readonly generator?: string;
  readonly crossCheck?: string;
  readonly openssl?: string;
  readonly aliases?: Readonly<Record<string, string>>;
  readonly expect: {
    readonly containers?: readonly string[];
    readonly objects?: {
      readonly certificate?: number;
      readonly csr?: number;
      readonly privateKey?: number;
    };
    readonly fragments?: readonly {
      readonly ref: string;
      readonly type: string;
      readonly role?: string;
      readonly repairs?: readonly string[];
    }[];
    readonly certificates?: readonly OpensslCertificate[];
    readonly paths?: readonly (readonly string[])[];
    readonly preferred?: readonly (readonly string[])[];
    readonly edges?: readonly {
      readonly child: string;
      readonly issuer: string;
      /** "ok" or the error OpenSSL reports for this link. */
      readonly openssl: string;
    }[];
    readonly findings: readonly {
      readonly code: string;
      readonly ref?: string;
    }[];
  };
}

export interface LoadedCase {
  /** Case directory relative to `corpus/`, e.g. `smoke/empty-input`. */
  readonly name: string;
  readonly directory: string;
  readonly definition: CorpusCase;
}

const schema: unknown = JSON.parse(
  readFileSync(join(corpusRoot, "case.schema.json"), "utf8"),
);
const validate = new Ajv2020({
  allErrors: true,
  strict: true,
}).compile<CorpusCase>(schema as object);

/** Loads and validates every `case.json` outside `corpus/local/`. */
export function loadCases(): LoadedCase[] {
  return globSync("**/case.json", { cwd: corpusRoot })
    .filter((file) => !file.startsWith("local/"))
    .sort()
    .map((file) => {
      const path = join(corpusRoot, file);
      const data: unknown = JSON.parse(readFileSync(path, "utf8"));
      if (!validate(data)) {
        const errors = (validate.errors ?? [])
          .map((error) => `${error.instancePath || "/"} ${error.message ?? ""}`)
          .join("; ");
        throw new Error(`Invalid corpus case ${file}: ${errors}`);
      }
      const directory = dirname(path);
      return {
        name: relative(corpusRoot, directory),
        directory,
        definition: data,
      };
    });
}

export function readCaseInput(testCase: LoadedCase, file: string): Uint8Array {
  return new Uint8Array(readFileSync(join(testCase.directory, file)));
}

/** Files below `corpus/local/` (never committed); empty when the folder is absent. */
export function localCorpusFiles(): string[] {
  if (!existsSync(localCorpusRoot)) {
    return [];
  }
  const files: string[] = [];
  const walk = (directory: string): void => {
    for (const entry of readdirSync(directory)) {
      if (entry.startsWith(".")) {
        continue;
      }
      const path = join(directory, entry);
      if (statSync(path).isDirectory()) {
        walk(path);
      } else {
        files.push(path);
      }
    }
  };
  walk(localCorpusRoot);
  return files.sort();
}
