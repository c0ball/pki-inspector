# Sprints

Stand: 13.12.2026

## Arbeitsweise

| Schritt | Ergebnis | Ablage | Stand |
| --- | --- | --- | --- |
| 1. Gesamtarchitektur planen und abstimmen | abgestimmte Architektur, offene Punkte entschieden | [`../architektur/`](../architektur/README.md) | abgestimmt am 07.12.2026 |
| 2. Plan in Sprints schneiden, Scope je Sprint festhalten | Sprint-Schnitt mit Ziel, Scope und Abnahme je Sprint | [`sprint-schnitt.md`](sprint-schnitt.md) | geschrieben am 07.12.2026 |
| 3. Je Sprint eine eigene Planungssession | Planungsdokument mit allen Details des Sprints | `sprint-NN-<thema>.md` | S1 bis S10 geplant und umgesetzt |
| 4. Umsetzung | Code, Tests, Korpusfälle, aktualisierte Doku | Repository | S1 bis S10 umgesetzt und abgenommen |

Regeln:

- Ein Sprint beginnt erst, wenn sein Planungsdokument abgestimmt ist.
- Die Planungssession prüft zuerst, ob Architektur und Scope noch stimmen;
  Änderungen fließen in die Architekturdokumente zurück, nicht nur ins
  Sprintdokument.
- Was ein Sprint an Entscheidungen trifft, steht in seinem Dokument und, wenn es
  über den Sprint hinaus gilt, in der Architektur.
- Nach der Umsetzung hält das Sprintdokument fest, was abweicht und was offen
  bleibt.
- Vorlage für neue Sprintdokumente: [`_vorlage.md`](_vorlage.md).

## Sprint-Schnitt

Ziel, Scope und Abnahme je Sprint stehen in [sprint-schnitt.md](sprint-schnitt.md).

| Sprint | Thema | Planungsdokument | Stand |
| --- | --- | --- | --- |
| S1 | Fundament | [sprint-01-fundament.md](sprint-01-fundament.md) | abgeschlossen |
| S1b | Gestaltung | [sprint-01b-gestaltung.md](sprint-01b-gestaltung.md) | abgeschlossen |
| S2 | Eingabe und Erkennung | [sprint-02-eingabe.md](sprint-02-eingabe.md) | abgeschlossen |
| S3 | Parser und Detailansicht | [sprint-03-parser.md](sprint-03-parser.md) | abgeschlossen |
| S4 | Analyse-Engine | [sprint-04-analyse.md](sprint-04-analyse.md) | abgeschlossen |
| S5 | Chain | [sprint-05-chain.md](sprint-05-chain.md) | abgeschlossen |
| S6 | Abgleich und MVP-Abnahme | [sprint-06-abgleich.md](sprint-06-abgleich.md) | abgeschlossen am 08.12.2026 (PR #16, Stand `3c3cbe3`); MVP abgenommen mit `0.2.1` und einem echten Vault-Zertifikat; `v0.1.0` nicht einzeln veröffentlicht |
| S7 | Quellen-Links und CSR aus Zertifikat (0.2.0) | [sprint-07-quellen-csr.md](sprint-07-quellen-csr.md) | abgeschlossen am 08.12.2026 (PR #17); Tag `v0.2.0` auf `2c4ff0e`, Image `ghcr.io/c0ball/pki-inspector:0.2.0` |
| S8 | Bereitstellung über GitHub Pages (0.2.1) | [sprint-08-github-pages.md](sprint-08-github-pages.md) | abgeschlossen am 08.12.2026 (PR #20); Tag `v0.2.1` auf `24a0d39`, Image `ghcr.io/c0ball/pki-inspector:0.2.1` und <https://c0ball.github.io/pki-inspector/>. Nächster Schritt: S9 |
| S9 | Algorithmen bewerten (0.3.0) | [sprint-09-algorithmen.md](sprint-09-algorithmen.md) | abgeschlossen am 13.12.2026 (PR #24); Tag `v0.3.0` auf `315d8e8`, Image `ghcr.io/c0ball/pki-inspector:0.3.0` und Pages. |
| S10 | ML-DSA (0.4.0) | [sprint-10-ml-dsa.md](sprint-10-ml-dsa.md) | abgeschlossen am 13.12.2026 (PR #26); Tag `v0.4.0` auf `dc2f5d5`, Image `ghcr.io/c0ball/pki-inspector:0.4.0` und Pages. |
| – | Wartung: Design-Galerie mit Live-Screens, Fußzeile mit Version und Commit (0.4.1) | ohne Sprintdokument | PR #28, #29 und #30; Tag `v0.4.1` auf `b88c4a1` am 13.12.2026, Image `ghcr.io/c0ball/pki-inspector:0.4.1` und Pages. Nächster Schritt: weitere Sprints nach Absprache; offen sind W5, W8, U2, U12 und R5 |
