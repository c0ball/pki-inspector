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
└── local/             your own real-world samples (git-ignored, never committed)
```

Further folders (`formats/`, `vault/`, `algorithms/`, `broken/`, …) arrive with
the sprints that need them; see `docs/architektur/testkorpus.md` (German).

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
- Expectations use codes and counts, never translated texts.
- Every case names its validation time, so results do not change over time.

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
