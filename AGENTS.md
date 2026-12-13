# AGENTS.md

Guidance for AI coding agents working in this repository. Humans: see
[CONTRIBUTING.md](CONTRIBUTING.md).

## What this is

PKI Inspector: a client-side web app that reads certificates, CSRs, chains and
keys, shows them and explains errors. No backend; all data stays in the browser.
Requirements, architecture and sprint plans are in `docs/` (German).

## Starting a session: where are we?

The repository is the single source of truth; nothing lives only in chat.

1. Read `docs/sprints/README.md`: the status table names the current sprint and
   the next step (planning session, implementation, acceptance).
2. Read that sprint's section in `docs/sprints/sprint-schnitt.md` and, if it
   exists, its planning document `docs/sprints/sprint-NN-<topic>.md`
   (decisions `S-NN-…`, tasks, acceptance, and "Ergebnis" once done).
3. Check open points due now in `docs/architektur/offene-punkte.md` and the
   architecture decisions `E1`… in `docs/architektur/README.md`.
4. Check the repository state: `git status`, `git log --oneline -10`,
   `gh pr list`, and the CI of open pull requests (`gh pr checks <number>`).

Ask the maintainer before starting anything the status table does not name
as the next step.

## Way of working

1. The overall architecture is agreed first (`docs/architektur/`).
2. Sprints are cut and scoped (`docs/sprints/sprint-schnitt.md`).
3. Each sprint gets its own planning session and document
   (`docs/sprints/sprint-NN-<topic>.md`).
4. Only then implementation starts, on a branch `sprint/NN-<topic>`, with a pull
   request to `main`. Never merge pull requests yourself; the maintainer merges.
5. When a sprint ends, fill in "Ergebnis" in its planning document, update the
   status table in `docs/sprints/README.md` and carry lasting decisions into
   `docs/architektur/`. A new session must be able to continue from the docs.

Planning sessions use the `grilling` skill: decisions are asked in rounds with
a recommended answer, then written into the planning document. Design work
(sprint S1b and every later UI change) uses design skills such as
`frontend-design` and `apple-design`; the result must not look like generic
AI output.

Do not start implementing a sprint whose planning document is not agreed.

User interface work follows the design reference in `docs/design/README.md`
(direction C, decision E18): use the tokens and the components in
`apps/web/src/components/`, build each view after its mockup, and record
deviations there. Strings from certificates always go through `UnsafeText`.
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
pnpm design          # design gallery (components, mockups, live screens) on http://localhost:5174
pnpm visual          # screenshot tests in the pinned Playwright container (Docker)
pnpm visual:update   # rewrite screenshot baselines; look at every changed image
```

Node 26.14.0 (`.nvmrc`), pnpm 12.26.0. Node 26 has no Corepack; install pnpm
with `npm install --global pnpm@12.26.0`. In non-interactive shells nvm may not
be active: put Node 26 first on `PATH` (for example
`export PATH="$HOME/.nvm/versions/node/v26.14.0/bin:$PATH"`). A `pnpm` that
is a Corepack shim cannot start pnpm 12.

`main` is protected: changes only via pull request with green checks
(lint, unit, image, e2e for three browsers).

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
