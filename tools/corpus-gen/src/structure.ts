// SPDX-License-Identifier: Apache-2.0
/**
 * Expected chain structure of the corpus (S-04-9): who issued which
 * certificate, as the generators intended it. Written down here by subject,
 * never read from the issuer field, so the corpus test checks the engine's
 * name and key matching against intent. Cases that break names or key
 * identifiers on purpose (corpus/broken) bring their own aliases and paths.
 */

export interface Intent {
  /** Short, readable name for aliases. */
  readonly alias: string;
  /** Subjects (RFC 4514) of the intended issuers; empty for self-signed. */
  readonly issuers: readonly (string | RegExp)[];
  readonly ca: boolean;
}

type Rule = readonly [RegExp, (match: RegExpExecArray) => Intent];

const PKI = "O=PKI Inspector Tests";

const rules: readonly Rule[] = [
  // tools/corpus-gen/src/parsing.ts: algorithms
  [
    /^CN=Algorithms (\S+) Root,O=PKI Inspector Tests$/u,
    () => ({ alias: "root", issuers: [], ca: true }),
  ],
  [
    /^CN=Algorithms (\S+) Intermediate,O=PKI Inspector Tests$/u,
    (match) => ({
      alias: "intermediate",
      issuers: [`CN=Algorithms ${match[1] ?? ""} Root,${PKI}`],
      ca: true,
    }),
  ],
  [
    /^CN=(rsa-2048|rsa-3072|rsa-4096|rsa-pss|ec-p256|ec-p384|ec-p521|ed25519)\.algorithms\.example\.test$/u,
    (match) => ({
      alias: "leaf",
      issuers: [
        `CN=Algorithms ${(match[1] ?? "").toUpperCase()} Intermediate,${PKI}`,
      ],
      ca: false,
    }),
  ],
  [
    /^CN=Foreign algorithm (\S+),O=PKI Inspector Tests$/u,
    (match) => ({ alias: match[1] ?? "foreign", issuers: [], ca: true }),
  ],
  [
    /^CN=pss-key\.algorithms\.example\.test$/u,
    () => ({
      alias: "leaf",
      issuers: [`CN=Algorithms PSS Issuer,${PKI}`],
      ca: false,
    }),
  ],
  // tools/corpus-gen/src/formats.ts
  [
    /^O=PKI Inspector Tests,CN=Example Formats Root$/u,
    () => ({ alias: "root", issuers: [], ca: true }),
  ],
  [
    /^O=PKI Inspector Tests,CN=Example Formats Intermediate$/u,
    () => ({
      alias: "intermediate",
      issuers: [`${PKI},CN=Example Formats Root`],
      ca: true,
    }),
  ],
  [
    /^CN=formats\.example\.test$/u,
    () => ({
      alias: "leaf",
      issuers: [`${PKI},CN=Example Formats Intermediate`],
      ca: false,
    }),
  ],
  // tools/corpus-gen/src/vault.ts
  [/^CN=Corpus Vault Root$/u, () => ({ alias: "root", issuers: [], ca: true })],
  [
    /^CN=Corpus Vault Intermediate$/u,
    () => ({
      alias: "intermediate",
      issuers: ["CN=Corpus Vault Root"],
      ca: true,
    }),
  ],
  [
    /^CN=v1-root\.example\.test$/u,
    () => ({ alias: "leaf", issuers: ["CN=Corpus Vault Root"], ca: false }),
  ],
  [
    /^CN=v\d[\w-]*\.example\.test$/u,
    () => ({
      alias: "leaf",
      issuers: ["CN=Corpus Vault Intermediate"],
      ca: false,
    }),
  ],
  // tools/corpus-gen/src/idm.ts
  [
    /^CN=Certificate Authority,O=IPA\.EXAMPLE\.TEST$/u,
    () => ({ alias: "ca", issuers: [], ca: true }),
  ],
  [
    /^CN=host1\.ipa\.example\.test,O=IPA\.EXAMPLE\.TEST$/u,
    () => ({
      alias: "host",
      issuers: ["CN=Certificate Authority,O=IPA.EXAMPLE.TEST"],
      ca: false,
    }),
  ],
  // tools/corpus-gen/src/letsencrypt.ts (Pebble names its CAs with a random suffix)
  [
    /^CN=Pebble Intermediate CA \w+$/u,
    () => ({
      alias: "intermediate",
      issuers: [/^CN=Pebble Root CA \w+$/u],
      ca: true,
    }),
  ],
  [
    /^CN=Pebble Root CA \w+$/u,
    () => ({ alias: "root", issuers: [], ca: true }),
  ],
];

/** Self-signed leaves of the names and validity cases. */
const selfSigned = /\.example\.test(,|$)|^$|fdp\.exe|^CN=Grüße aus Köln,/u;

/**
 * The intended structure of a certificate. `issuerDisplay` is only consulted
 * for the Let's Encrypt leaf, whose subject is empty by design.
 */
export function intentOf(
  subject: string,
  issuerDisplay: string,
  isCa: boolean,
): Intent | undefined {
  for (const [pattern, intent] of rules) {
    const match = pattern.exec(subject);
    if (match !== null) {
      return intent(match);
    }
  }
  if (
    subject === "" &&
    /^CN=Pebble Intermediate CA \w+$/u.test(issuerDisplay)
  ) {
    return {
      alias: "leaf",
      issuers: [/^CN=Pebble Intermediate CA \w+$/u],
      ca: false,
    };
  }
  if (selfSigned.test(subject)) {
    return { alias: "leaf", issuers: [], ca: isCa };
  }
  return undefined;
}

export const matchesSubject = (
  pattern: string | RegExp,
  subject: string,
): boolean =>
  typeof pattern === "string" ? pattern === subject : pattern.test(subject);
