# PKI Inspector

A purely client-side web app that reads certificates, CSRs, chains and keys from
any source, presents them clearly and explains what is wrong. All data stays in
the browser: a strict Content Security Policy blocks network access for scripts,
and nothing is stored except your language and theme.

Use it online at <https://c0ball.github.io/pki-inspector/> or run the container
yourself. Version 0.4.1 shows its version and commit in the footer; 0.4.0
reads and verifies ML-DSA, the post-quantum signature of FIPS 204; 0.3.0
assesses key and signature algorithms; 0.2.1 publishes every release on GitHub
Pages; 0.2.0 added links to the sources of findings and “Extract CSR” to the
MVP, which was accepted with 0.2.1 and never released as a version of its own.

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
- **Reads post-quantum signatures:** ML-DSA-44, -65 and -87 (RFC 9881) in
  certificates, CSRs and private keys, the latter with the seed, the expanded
  key or both. They are checked the same way in every browser, with
  `@noble/post-quantum` in the analysis worker, because Firefox and Safari
  have no ML-DSA in WebCrypto yet. The details show the security category and
  the sizes; “Extract CSR” signs with ML-DSA keys too.
- **Compares CSR, certificate and key:** same public key, subject, SANs and the
  requested extensions, as a table. A CSR can also be compared by hand with a
  certificate that has a different key.
- **Explains findings:** each finding says what happened, why it matters and
  how to fix it, in English and German, and links its source (an RFC section
  or X.690) to look it up in a new tab. The catalogue is in
  `packages/core/src/findings/`.
- **Assesses algorithms:** warns at CA certificates with a P-256 key, which
  Chrome and Microsoft stop trusting in 2027, and reports RSA keys below 2048
  bits and SHA-1 or MD5 signatures. The precautionary checks, a switch above
  the findings, also report keys on curves the NSA asks to replace now and
  certificates valid beyond the NIST deadlines for classical keys. This
  guidance is dated (the About dialog shows the date); a newer release updates
  it.
- **Extracts a CSR from a certificate:** with the same subject, SANs, key
  usage, extended key usage and basic constraints. If the matching private key
  is loaded, the worker signs the CSR and only the CSR leaves it; otherwise the
  app writes an OpenSSL configuration to build the CSR with your own key.

## Privacy and security

- Nothing leaves the browser. There is no backend; the Content Security Policy
  (`connect-src 'none'`) stops scripts from sending data anywhere, in the page
  and in the analysis worker. This also holds where the page comes without
  security headers, as on GitHub Pages: the policy is in the page itself, and
  the worker inherits it.
- Inputs are analysed in a web worker. Private keys are only used to compare
  public keys: they stay in the worker, are never shown, stored or exported,
  and no snapshot sent to the interface contains their bytes (tested for every
  key in the test corpus).
- Only your language, theme and the precautionary-checks switch are kept, in
  `localStorage`. Reloading the page empties the inventory.
- The server that delivers the page sees your IP address, like any web server,
  but never your inputs. For the online version that server is GitHub's; see
  the
  [GitHub General Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).
- The app does not start inside a frame of another site; it shows a link that
  opens it directly instead.
- PKI Inspector is provided as is, without warranty (Apache License 2.0).
  Check important results yourself.

## Use it online

Open <https://c0ball.github.io/pki-inspector/>. Every release appears there,
with the same files as the container image of that release, after the same
tests. GitHub Pages sends none of the security headers listed below; the
Content Security Policy comes with the page as a meta tag and covers the page
and the worker. What only headers can do (for example `nosniff` and the
cross-origin policies) is missing there. If that matters to you, or if you want
the tool inside your own network, run the container.

## Run it yourself

```sh
docker run --rm --read-only --tmpfs /tmp -p 127.0.0.1:8080:8080 ghcr.io/c0ball/pki-inspector:0.4.1
```

Then open <http://localhost:8080>.

- **Image tags:** `0.4.1` and `0.4` for this release, `latest` for the newest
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

## Limits of 0.4.1

- No path validation after RFC 5280 yet (basic constraints, path length, name
  constraints, key usage of CAs); the chain shows signatures, names and key IDs.
- No trust store: a self-signed CA certificate counts as a root, and the P-256
  warning cannot tell whether a root is publicly trusted.
- The algorithm guidance is built in and cannot update itself: the app sends
  nothing, so it fetches nothing either.
- No PKCS#12, no CRLs, no encrypted private keys (they are recognised and
  reported).
- Of the post-quantum methods only ML-DSA: SLH-DSA, ML-KEM, HashML-DSA and
  composite certificates are named but not checked. For an ML-DSA key,
  `openssl req` with the generated configuration needs OpenSSL 3.5 or newer.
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
| `pnpm design` | design gallery on `http://localhost:5174`, see below |
| `pnpm visual` | screenshot tests in the pinned Playwright container (needs Docker) |
| `pnpm visual:update` | rewrite the screenshot baselines after an intended change |
| `docker build -t pki-inspector .` | container image |

To run the end-to-end tests against a running container instead:
`E2E_BASE_URL=http://127.0.0.1:8080 E2E_TARGET=container pnpm e2e`.

### Design gallery

`pnpm design` starts the design gallery with hot reload on
`http://localhost:5174`. It is a separate Vite entry in `apps/web/design/`,
built from the app's tokens and components, served with the same CSP, and
never part of the image. It has four groups:

| Group | What it shows |
| --- | --- |
| Foundations | colours, typography, status marks and roles |
| Components | controls, notices and states, lists and tables, values, the chain; each in the states the views need |
| Screens | the reference screen and mockups 01–11 with invented data: the design reference the views were built after |
| Live screens | 12 on: the real app with the real engine and test files from the corpus, each in one state, for example an open "Extract CSR" dialog; they change with the app |

Each page has a hash route, for example `http://localhost:5174/#/components/chain`
or `http://localhost:5174/#/screens/16-ml-dsa`. Screens open at full size; the
browser's back button returns to the list. `?theme=light|dark` and
`?lang=de|en` fix the look and the language:
`http://localhost:5174/?theme=dark&lang=de#/screens/13b-csr-config`.

`pnpm visual` takes a screenshot of every page in light and dark. The
baselines of the mockups are the pictures in `docs/design/mockups`; all
others are in `apps/web/e2e/visual/__screenshots__`. The design principles
and the list of screens are in [docs/design/README.md](docs/design/README.md)
(German).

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
