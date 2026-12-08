# PKI Inspector

A purely client-side web app that reads certificates, CSRs, chains and keys from
any source, presents them clearly and explains what is wrong. All data stays in
the browser: a strict Content Security Policy blocks network access for scripts,
and nothing is stored except your language and theme.

Version 0.2.0 adds links to the sources of findings and “Extract CSR” to the first release, 0.1.0 (the MVP).

## What it does

- **Reads what you have:** PEM, DER, Base64, PKCS#7 bundles, text around PEM
  blocks (such as `openssl s_client -showcerts` or `openssl x509 -text`), and
  every output form of HashiCorp Vault's PKI engine: JSON with or without the
  `data` wrapper, the table format of the CLI, single fields and `pem_bundle`.
  Broken blocks are repaired where it is safe, and the repair is reported.
- **Explains each object:** subject, SANs, validity with a traffic light,
  algorithm, extensions with a short explanation, fingerprints, key IDs and
  where the object was found. Names with control or bidi characters show those
  characters as marks instead of applying them.
- **Builds the chain:** issuers by name or key identifier, signatures checked
  in the browser, every path with the preferred one marked, missing issuers as
  placeholders with their AIA URL, cross-signed and key-rollover certificates.
  The chain shows the paths of the selected object.
- **Compares CSR, certificate and key:** same public key, subject, SANs and the
  requested extensions, as a table. A CSR can also be compared by hand with a
  certificate that has a different key.
- **Explains findings:** each finding says what happened, why it matters and
  how to fix it, in English and German, and links its source (an RFC section
  or X.690) to look it up in a new tab. The catalogue is in
  `packages/core/src/findings/`.
- **Extracts a CSR from a certificate:** with the same subject, SANs, key
  usage, extended key usage and basic constraints. If the matching private key
  is loaded, the worker signs the CSR and only the CSR leaves it; otherwise the
  app writes an OpenSSL configuration to build the CSR with your own key.

## Privacy and security

- Nothing leaves the browser. There is no backend; the Content Security Policy
  (`connect-src 'none'`) stops scripts from sending data anywhere.
- Inputs are analysed in a web worker. Private keys are only used to compare
  public keys: they stay in the worker, are never shown, stored or exported,
  and no snapshot sent to the interface contains their bytes (tested for every
  key in the test corpus).
- Only your language and theme are kept, in `localStorage`. Reloading the page
  empties the inventory.

## Run it

```sh
docker run --rm --read-only --tmpfs /tmp -p 127.0.0.1:8080:8080 ghcr.io/c0ball/pki-inspector:0.2.0
```

Then open <http://localhost:8080>.

- **Image tags:** `0.2.0` and `0.2` for this release, `latest` for the newest
  release, `main` and `sha-<commit>` for the current development state. The
  image is based on `nginxinc/nginx-unprivileged`, runs as an unprivileged
  user on port 8080, works with a read-only root file system and has a health
  check.
- **TLS:** The browser's cryptography interface (WebCrypto) only exists on
  secure origins. Outside `localhost`, put a TLS endpoint in front of the
  container, such as a reverse proxy or an ingress. Without one the app
  explains what is missing instead of starting.
- **Security headers:** nginx sends a strict CSP, `X-Content-Type-Options`,
  `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` and
  `Cross-Origin-Resource-Policy` on every response. A reverse proxy in front
  should pass them on unchanged and add HSTS.
- **Other web servers:** The static files in the image (or `apps/web/dist/site`
  after `pnpm build`) run on any web server. The CSP travels with them as a meta
  tag; the full set of headers is generated during the build
  (`apps/web/dist/nginx/security-headers.conf`). Opening `index.html` from the
  file system does not work, because modules and workers need HTTP.
- **Updates:** pull the new tag and restart the container. Nothing is stored on
  the server side, so there is nothing to migrate.

## Use it

- **Load inputs** by dropping files on the left, choosing files, or pasting text
  into the field or anywhere in the app (Ctrl+Enter or ⌘+Enter analyses the
  field). Inputs add up; remove them one by one or all at once.
- **Get a server's chain:** under the paste field, "Get a server's chain with
  OpenSSL" builds the command for a host and port, for example
  `openssl s_client -connect example.com:443 -servername example.com -showcerts </dev/null`.
  Run it in a terminal and paste the whole output. For mail servers add
  `-starttls smtp` (or `imap`, `pop3`) and use their port. The app itself makes
  no connection.
- **Select an object** in the list, in the chain or through a finding; all
  three follow the selection. The details pane has a "Comparison" tab for CSRs,
  certificates and keys that take part in a comparison.
- **Extract CSR:** the button in the head of a certificate's details opens a
  dialog that lists what goes into the CSR. With the matching private key in
  the inventory it shows the signed CSR to copy or download
  (`<common name>.csr`). Without it, download `<common name>.cnf` and run
  `openssl req -new -key <your key> -config <common name>.cnf -out <common name>.csr`.
  The dialog names what the configuration cannot carry over exactly, such as
  multi-valued RDNs or values longer than OpenSSL allows.
- **Look up a source:** links under "Source" in a finding open the RFC section
  in a new tab. Following one is a normal navigation; the app itself still
  sends nothing.
- **Keyboard:** every control is reachable with Tab; arrow keys move through
  the object list and along the chain, Enter or Space selects.
- **Check time:** validity and findings are checked at "now" by default. "Check
  at …" under the object list sets another moment, for example the date a
  certificate will be deployed.
- **Language and theme:** German or English, light, dark or as the system.

## Limits of 0.2.0

- No path validation after RFC 5280 yet (basic constraints, path length, name
  constraints, key usage of CAs); the chain shows signatures, names and key IDs.
- No trust store: a self-signed CA certificate counts as a root.
- No PKCS#12, no CRLs, no encrypted private keys (they are recognised and
  reported), no ML-DSA.
- No export of keys, and no new key pairs: a CSR comes from a loaded key or
  from your own key with the OpenSSL configuration. RSA-PSS keys get the
  configuration.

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
