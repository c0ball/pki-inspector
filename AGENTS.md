# AGENTS.md

Guidance for AI coding agents working in this repository. Humans: see
[CONTRIBUTING.md](CONTRIBUTING.md).

## What this is

PKI Inspector: a client-side web app that reads certificates, CSRs, chains and
keys, shows them and explains errors. No backend; all data stays in the browser.
Requirements, architecture and sprint plans are in `docs/` (German).

## Way of working

1. The overall architecture is agreed first (`docs/architektur/`).
2. Sprints are cut and scoped (`docs/sprints/sprint-schnitt.md`).
3. Each sprint gets its own planning session and document
   (`docs/sprints/sprint-NN-<topic>.md`).
4. Only then implementation starts, on a branch `sprint/NN-<topic>`, with a pull
   request to `main`. Never merge pull requests yourself; the maintainer merges.

Do not start implementing a sprint whose planning document is not agreed.
Decisions that outlive a sprint go back into the architecture documents.

## Language

- Code, comments, test names, test data (`case.json`) and every README: English.
- Documents under `docs/`: German, with English technical terms (Subject, SAN).
- User interface and finding texts: English reference catalog plus German.
- Commits: Conventional Commits in English, without AI attribution lines.

## Commands

```sh
pnpm install --frozen-lockfile
pnpm lint            # ESLint + Prettier check
pnpm typecheck
pnpm lint:probe      # proves boundary, SPDX and raw-HTML rules fire
pnpm test            # unit, corpus, component tests
pnpm build
pnpm e2e             # Playwright, three browsers, against vite preview
```

Node 26.14.0 (`.nvmrc`), pnpm 12.26.0. Node 26 has no Corepack; install pnpm
with `npm install --global pnpm@12.26.0`.

## Architecture rules

- `packages/core`: pure TypeScript, compiled without DOM types. WebCrypto is
  passed in as `CryptoBackend`. Web code imports only `@pki-inspector/core`
  (public API in `packages/core/src/index.ts`). `eslint-plugin-boundaries`
  enforces this.
- The whole pipeline runs in the analysis worker (`apps/web/src/worker/`).
  Private keys never leave the worker; snapshots carry no key bytes.
- Files go to the worker as `File` objects; the main thread does not read them.
- Findings are data: a code from the catalog plus parameters. Texts live only in
  `packages/core/src/findings/texts.*.ts`. Every code needs a corpus case.
- Strings from certificates are untrusted: no `dangerouslySetInnerHTML`.
- `erasableSyntaxOnly`: no `enum`, no `namespace`, no parameter properties.
- Every source file starts with `// SPDX-License-Identifier: Apache-2.0`.

## Security headers and CSP

The single source is `apps/web/config/security-headers.ts`. The build writes the
CSP as a meta tag and generates the nginx snippet; `vite preview` serves the same
headers. Never add `'unsafe-inline'` or remote origins. Inline styles that a
library injects must be allowed by hash, with an E2E test proving no violation.

## Dependencies

Exact versions only, no `^`. New dependencies need a reason; licenses outside
the allow list in `apps/web/config/third-party-notices.ts` fail the build.

## Test material

`corpus/keys/` and `apps/web/e2e/fixtures/` contain private keys generated only
for tests. Never add real keys or certificates from real systems; real samples
belong in `corpus/local/`, which git ignores.
