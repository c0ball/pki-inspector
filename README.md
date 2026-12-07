# PKI Inspector

A purely client-side web app that reads certificates, CSRs, chains and keys from
any source, presents them clearly and explains what is wrong. All data stays in
the browser: a strict Content Security Policy blocks network access for scripts,
and nothing is stored except your language and theme.

**Status:** sprint 1 of the MVP (foundation). The app shell, the analysis worker,
the security headers and the container image are in place; reading and checking
certificates follows in the next sprints.

## Run it

```sh
docker run --rm --read-only --tmpfs /tmp -p 127.0.0.1:8080:8080 ghcr.io/c0ball/pki-inspector:main
```

Then open <http://localhost:8080>. The browser's cryptography interface
(WebCrypto) only exists on secure origins, so outside `localhost` the container
needs a TLS endpoint in front of it, such as a reverse proxy or an ingress. The
app explains this instead of starting when it is missing.

The static files in the image also run on any other web server. The CSP travels
with them as a meta tag; the full set of security headers is generated during
the build (`apps/web/dist/nginx/security-headers.conf`).

## Develop

Requirements: Node 26.14.0 (see `.nvmrc`) and pnpm 12.26.0. Node 26 no longer
ships Corepack, so install pnpm explicitly:

```sh
nvm install          # uses .nvmrc
npm install --global pnpm@12.26.0
pnpm install
pnpm --filter @pki-inspector/web exec playwright install
```

| Command | What it does |
| --- | --- |
| `pnpm --filter @pki-inspector/web dev` | development server (without CSP, for hot reload) |
| `pnpm lint` | ESLint and Prettier check |
| `pnpm typecheck` | TypeScript in every package |
| `pnpm lint:probe` | proves the architecture lint rules still fire |
| `pnpm test` | unit, corpus and component tests |
| `pnpm build` | production build into `apps/web/dist` |
| `pnpm e2e` | end-to-end tests in Chromium, Firefox and WebKit against `vite preview` |
| `pnpm design` | design gallery with building blocks and mockups on `http://localhost:5174` |
| `pnpm visual` | screenshot tests in the pinned Playwright container (needs Docker) |
| `pnpm visual:update` | rewrite the screenshot baselines after an intended change |
| `docker build -t pki-inspector .` | container image |

To run the end-to-end tests against a running container instead:
`E2E_BASE_URL=http://127.0.0.1:8080 E2E_TARGET=container pnpm e2e`.

## Repository layout

| Path | Content |
| --- | --- |
| `packages/core` | detection, parsing, object model and analysis; pure TypeScript without DOM |
| `apps/web` | React user interface, analysis worker, design gallery, build configuration, E2E and screenshot tests |
| `corpus` | test corpus: real and deliberately broken inputs with expected results |
| `tools/corpus-gen` | generators for the corpus |
| `deploy/nginx` | nginx configuration of the container |
| `docs` | requirements, architecture and sprint plans (in German) |

Contributing: see [CONTRIBUTING.md](CONTRIBUTING.md). Security issues: see
[SECURITY.md](SECURITY.md).

## License

Apache License 2.0, see [LICENSE](LICENSE) and [NOTICE](NOTICE). Every build
lists the bundled third-party software in `THIRD-PARTY-NOTICES.txt`.
