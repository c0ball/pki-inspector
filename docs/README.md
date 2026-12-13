# Dokumentation

| Dokument | Inhalt |
| --- | --- |
| [Anforderungen](PKI-Inspector-Anforderungen.md) | Ziel, Anwendungsfälle, Formate, Prüfungen, Roadmap |
| [Architektur](architektur/README.md) | MVP-Umfang, Pipeline, Module, Entscheidungen, Projektstruktur, Technologie |
| [Datenmodell](architektur/datenmodell.md) | Eingaben, Objekte, Graph, Abgleich, Befunde, Snapshot |
| [Befundkatalog](architektur/befundkatalog.md) | alle Befundcodes des MVP mit Schweregrad und Quelle |
| [Testkorpus](architektur/testkorpus.md) | Aufbau, Erzeugung und Testarten |
| [Auslieferung](architektur/auslieferung.md) | Dockerfile, nginx, CSP, Sicherheits-Header |
| [Offene Punkte](architektur/offene-punkte.md) | Unklarheiten und Widersprüche in den Anforderungen |
| [Gestaltung](design/README.md) | Zielbild, Prinzipien, Tokens, Bausteine und Mockups aller Hauptansichten |
| [Sprints](sprints/README.md) | Arbeitsweise, Stand der Sprints, je Sprint ein Planungsdokument |
| [Sprint-Schnitt](sprints/sprint-schnitt.md) | Ziel, Scope und Abnahme der MVP-Sprints (S1, S1b, S2 bis S6) |
| [Kryptolage Dezember 2026](recherche/kryptolage-2026-12.md) | Recherche zu elliptischen Kurven und Post-Quanten-Kryptografie; Relevanz für das Tool und Vorschlag für S9 |

## Arbeitsweise

1. Gesamtarchitektur planen und abstimmen.
2. Plan in Sprints schneiden und den Scope je Sprint festhalten.
3. Je Sprint eine eigene Planungssession für die Details.
4. Umsetzung.

Details in [sprints/README.md](sprints/README.md).

## Konventionen

- **Sprache:** Code ist englisch, also Bezeichner, Kommentare, Testnamen und
  Testdaten wie `case.json`. Englisch sind auch das README im Projektstamm und
  alle READMEs in Code-Ordnern, z. B. `corpus/README.md`. Die Dokumente unter
  `docs/` bleiben deutsch; Fachbegriffe (Subject, SAN, AKI) bleiben dort
  englisch. Texte der Oberfläche und der Befunde gibt es in beiden Sprachen.
- Jedes Dokument beginnt mit einer Stand-Zeile.
- Entscheidungen haben IDs: `E…` in der Architektur, `S-NN-…` in Sprintdokumenten.
