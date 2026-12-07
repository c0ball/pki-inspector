# Test corpus

Real and deliberately broken inputs with their complete expected analysis
results. The corpus test (`packages/core/test/corpus.test.ts`) runs every case;
the catalog coverage test fails if a finding code has no case.

## Layout

```
corpus/
├── case.schema.json   JSON Schema for case.json
├── keys/              fixed test keys, reused by every generator
├── smoke/             minimal cases that exercise the runner itself
├── formats/           encodings, repairs, containers and names (generated)
├── vault/             unmodified outputs of a Vault 2.2.2 dev server (generated)
├── algorithms/        every MVP algorithm and key format, foreign algorithms (generated)
├── broken/            unreadable extensions and structures, validity (generated)
├── idm/               ipa cert-show and certmonger formats from an own test CA (generated)
├── letsencrypt/       certbot layout issued by Pebble (generated)
└── local/             your own real-world samples (git-ignored, never committed)
```

`perf/` and more `broken/` cases arrive with the analysis in sprint 4; see
`docs/architektur/testkorpus.md` (German).

## A case

A case is a folder with its input files and a `case.json`:

```json
{
  "$schema": "../../case.schema.json",
  "description": "What the case covers, in English",
  "inputs": ["bundle.pem"],
  "validationTime": "2027-01-01T00:00:00Z",
  "expect": {
    "containers": ["pem"],
    "objects": { "certificate": 3, "csr": 0, "privateKey": 0 },
    "paths": [["leaf", "intermediate", "root"]],
    "findings": [{ "code": "CHAIN.ORDER", "ref": "bundle.pem" }]
  },
  "aliases": { "leaf": "sha256:…" }
}
```

- `findings` is the **complete** expected set; any extra finding fails the case.
- `certificates` lists what OpenSSL reads from every certificate (fingerprints,
  serial, subject, issuer, SANs, validity), matched by SHA-256; the corpus test
  compares it with the own parser and requires it for every parsed certificate.
- `fragments` is the complete list of expected fragments with `type`, Vault
  `role` and `repairs`. `ref` names the location: `chain.pem:pem[1]` (second
  PEM block), `response.json:data.ca_chain[0]` (JSON path),
  `response.json:data.certificate#1` (second block inside a JSON string),
  `chain.p7b/p7[0]` (first certificate inside a PKCS#7), `leaf.der` (whole
  file).
- Expectations use codes and counts, never translated texts.
- Every case names its validation time, so results do not change over time.

## Generating cases

Generated cases are committed; CI never regenerates them, because ECDSA
signatures and Vault serials differ on every run. Each run rewrites the inputs
and the `case.json` of every case it owns.

```sh
pnpm --filter @pki-inspector/corpus-gen formats      # corpus/formats from corpus/keys
pnpm --filter @pki-inspector/corpus-gen vault        # corpus/vault, needs Docker
pnpm --filter @pki-inspector/corpus-gen parsing      # algorithms, broken, formats/names-*
pnpm --filter @pki-inspector/corpus-gen idm          # corpus/idm
pnpm --filter @pki-inspector/corpus-gen letsencrypt  # corpus/letsencrypt, needs Docker
pnpm --filter @pki-inspector/corpus-gen crosscheck   # expect.certificates from OpenSSL, all or named cases
```

Run `crosscheck` after every generator. It needs OpenSSL 3 or later on `PATH`
and records the version in each `case.json`.

`parsing` builds certificates byte by byte (`src/x509build.ts`) and signs them
with `node:crypto`, so names can use every string type and algorithms outside
WebCrypto (Ed448, brainpoolP256r1, DSA) get real signatures. Root and
intermediate keys are made per run and never written; leaf keys come from
`keys/`.

`letsencrypt` starts Pebble and certbot (pinned by digest in
`tools/corpus-gen/letsencrypt/compose.yaml`) without publishing any port. Pebble
accepts every challenge; certbot fetches an RSA and an ECDSA certificate in
`standalone` mode. Pebble decides the lifetime, so each case checks one day after
issuance.

`vault` starts `hashicorp/vault:2.2.2` (pinned by digest in
`tools/corpus-gen/vault/compose.yaml`) on `127.0.0.1:8200` with the root token
`root`, sets up a root mount `pki` and an intermediate mount `pki_int` with
roles for RSA, EC and Ed25519, and records V1 to V8 through the CLI and the API.
V9 is copied out of the web UI of the same server with Playwright, using the
UI's copy buttons. The server keeps running for a look around; stop it with
`docker compose -f tools/corpus-gen/vault/compose.yaml down`.

If a Vault UI change breaks V9, copy it by hand: start the server with
`docker compose -f tools/corpus-gen/vault/compose.yaml up -d`, sign in to
`http://127.0.0.1:8200/ui` with the token `root`, open `pki_int`, then
Certificates, pick a certificate and press Copy; save the clipboard as
`corpus/vault/v9-web-ui/certificate.pem`. Under Issuers, open the default issuer
and copy its CA chain into `ca_chain.pem`. Paste with an editor that keeps the
text unchanged.

## Test keys

`keys/` holds private keys generated once by
`pnpm --filter @pki-inspector/corpus-gen keys`. **They exist only for tests and
protect nothing.** Generators reuse them so subject key identifiers and
fingerprints stay stable. GitHub secret scanning ignores this folder
(`.github/secret_scanning.yml`).

Never commit real private keys or certificates from real systems.

## Local samples

Put your own outputs (for example from your Vault) into `corpus/local/`. Git
ignores the folder. The corpus test picks the files up locally with a minimum
expectation: every file is read without errors.
