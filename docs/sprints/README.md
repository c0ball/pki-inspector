# Sprints

Stand: 07.12.2026

## Arbeitsweise

| Schritt | Ergebnis | Ablage | Stand |
| --- | --- | --- | --- |
| 1. Gesamtarchitektur planen und abstimmen | abgestimmte Architektur, offene Punkte entschieden | [`../architektur/`](../architektur/README.md) | abgestimmt am 07.12.2026 |
| 2. Plan in Sprints schneiden, Scope je Sprint festhalten | Sprint-Schnitt mit Ziel, Scope und Abnahme je Sprint | [`sprint-schnitt.md`](sprint-schnitt.md) | geschrieben am 07.12.2026 |
| 3. Je Sprint eine eigene Planungssession | Planungsdokument mit allen Details des Sprints | `sprint-NN-<thema>.md` | S1 bis S5 geplant und umgesetzt; S6 geplant und abgestimmt |
| 4. Umsetzung | Code, Tests, Korpusfälle, aktualisierte Doku | Repository | S1 bis S5 umgesetzt; S6 umgesetzt, lokaler Test und Endabnahme offen |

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
| S6 | Abgleich und MVP-Abnahme | [sprint-06-abgleich.md](sprint-06-abgleich.md) | umgesetzt am 07.12.2026 (PR #16); lokaler Test mit echten Vault-Ausgaben und Endabnahme (nächster Schritt) |
| S7 | Quellen-Links und CSR aus Zertifikat (0.2.0) | – | vorentschieden im [Sprint-Schnitt](sprint-schnitt.md#s7--quellen-links-und-csr-aus-zertifikat-nach-dem-mvp); Planung nach dem Abschluss von S6 |
