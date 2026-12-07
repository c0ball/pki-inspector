# Contributing

Thank you for helping. A few rules keep the project trustworthy and easy to
review.

## How work is organised

The MVP is built in sprints. Each sprint has a planning document in
`docs/sprints/` (in German) that is agreed before implementation starts. Larger
changes should start with an issue, so they can be planned the same way.

## Pull requests

- Branch from `main`, open a pull request, keep CI green. `main` only accepts
  pull requests with passing checks and is merged with "Rebase and merge".
- Commits follow [Conventional Commits](https://www.conventionalcommits.org/)
  in English: `feat:`, `fix:`, `docs:`, `test:`, `build:`, `ci:`, `chore:`.
- Code, comments, test names, test data and READMEs are in English. The
  planning documents under `docs/` are in German.
- Every source file starts with `// SPDX-License-Identifier: Apache-2.0`.
- Dependencies are pinned to exact versions. Add one only if it is clearly
  needed; every dependency is code that runs next to private keys.

## Rules that protect users

- `packages/core` stays free of DOM and React; WebCrypto is passed in.
- Private keys stay inside the analysis worker. The user interface only ever
  receives algorithm, format and the public key fingerprint.
- Certificate fields are untrusted input: never render raw HTML.
- No network access, no telemetry, no external resources. The CSP enforces
  `connect-src 'none'`; do not weaken it.

## Design

The user interface follows the design reference in
[`docs/design/README.md`](docs/design/README.md) (German): tokens, components
and mockups of every main view. Run `pnpm design` to see them. A change to
the look updates the screenshot baselines with `pnpm visual:update`; review
every changed image before you commit it.

## Tests

Every finding the app reports needs at least one case in `corpus/`; a test
enforces this. Never commit real private keys or certificates from real
systems. Put your own real-world samples into `corpus/local/`, which git
ignores.

## License

By contributing you agree that your contribution is licensed under the Apache
License 2.0, including its patent grant (section 5). Mark files you change
substantially, as section 4 of the license asks.
