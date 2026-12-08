# Security policy

PKI Inspector handles certificates and, for comparisons, private keys. It is
designed so that no user data leaves the browser. If you find a way around that,
or any other vulnerability, please report it privately.

## Reporting a vulnerability

Use GitHub's private vulnerability reporting:
<https://github.com/c0ball/pki-inspector/security/advisories/new>

Please include what you found, how to reproduce it and which version or commit
you tested (the About dialog shows both). Do not open a public issue and do not
attach real private keys or certificates from production systems; test material
is enough.

## Scope

Of particular interest:

- any network request carrying user data, or a way around the Content Security
  Policy,
- private key material reaching the user interface, a log, storage or an export,
- input that crashes, hangs or takes over the analysis worker,
- script injection through certificate fields,
- a way to use the app inside a frame of another site, or to make the analysis
  worker send a request, including on GitHub Pages, which sends no security
  headers.

## Supported versions

Supported are the latest release, as the image
`ghcr.io/c0ball/pki-inspector:latest` (and its version tag) and on
<https://c0ball.github.io/pki-inspector/>, and the latest state of `main`
(image tag `main`).
