# Sprint 01b: Gestaltung

Stand: 07.12.2026 · abgeschlossen

## Ziel

Nach diesem Sprint hat die Oberfläche eine eigene, durchdachte Gestalt
(Richtung C „Präzisionswerkzeug“): Design-Tokens hell und dunkel,
Basisbausteine, ein umgestaltetes Gerüst und Mockups aller Hauptansichten mit
realistischen Daten. S2 bis S6 bauen ihre Ansichten danach gegen eine feste
Vorlage, statt die Gestaltung jedes Mal neu zu erfinden.

## Scope

| Im Sprint | Nicht im Sprint |
| --- | --- |
| Zielbild als Arbeitsannahme, Gestaltungsprinzipien der Richtung C | fachliche Funktionen (ab S2), auch keine funktionslose Ablagefläche im Gerüst |
| Design-Tokens hell und dunkel: Farben mit acht Statuszuständen, Typo-Skala, Abstände, Radien, Schatten, Material, Bewegung | Layout-Berechnung des Graphen (S5); der Graph-Knoten erscheint nur als statisches SVG im Mockup |
| selbst gehostete Schriften (Instrument Sans, Fragment Mono), Icons (Phosphor plus sechs eigene Rollen-Symbole) | Verschieben, Zoomen und Gesten im Graph (S5) |
| Basisbausteine (siehe S-01b-13) mit Unit- und Komponententests | Erkennen unsicherer Zeichen als Befund im Kern (Entscheidung in S3) |
| Galerie als eigener Vite-Einstieg: Bausteine in allen Zuständen, Referenzbildschirm, Mockups der Hauptansichten | Animationsbibliothek |
| Anwendung auf das Gerüst: Kopfzeile, Bereiche, Leerzustände, „Über“-Dialog, Secure-Context-Seite, Worker-Fehlerbanner, Wortmarke, Signet, Favicon | Untersuchung weiterer Richtungen (A und B verworfen, S-01b-5) |
| visuelle Regressionstests mit Playwright, CI-Job `visual` | |
| Doku unter `docs/design/`, Architekturentscheidung E18 | |

Bezug zu den Anforderungen: nicht-funktionale Anforderungen Bedienung
(Tastatur, Dark Mode, WCAG AA) und Sprache; Leitprinzip Datenschutz (keine
externen Ressourcen). Keine Befundcodes, keine Korpusfälle.

## Vorab geprüft

- **Architektur und Sprint-Schnitt** gelten. Abweichung vom Sprint-Schnitt:
  Statt zwei bis drei Richtungen als Mockups zu bauen, wurde die Richtung in der
  Planung anhand von drei Steckbriefen gewählt (S-01b-5). Der Prüfpunkt im
  Browser liegt deshalb auf dem Referenzbildschirm in Richtung C (Zwischenabnahme).
- **S-01-10 neu geprüft** (offener Punkt aus dem Sprint-Schnitt): Systemschriften
  werden durch selbst gehostete Schriften ersetzt (S-01b-7); der reine Schriftzug
  wird um ein Signet ergänzt (S-01b-16). Aufbau, „Desktop zuerst“ und „Status
  immer mit Symbol und Text“ gelten weiter.
- **U11 (Zielgruppe)** bleibt bis vor v1 offen; S1b arbeitet mit dem Zielbild aus
  S-01b-3 als Annahme.
- **Lizenzen:** Die erlaubte Liste in `apps/web/config/third-party-notices.ts`
  enthält kein OFL-1.1; fast alle freien Schriften stehen darunter. Der
  Lizenzsammler erfasst heute nur JavaScript-Bundles.
- **Schweregrade im Kern:** `error | warning | info`
  (`packages/core/src/findings/types.ts`); die Oberfläche braucht darüber hinaus
  weitere Zustände (S-01b-10).
- **Stand des Gerüsts:** neutrale Tokens in `apps/web/src/styles/tokens.css`
  (Systemschriften, Blau als Akzent), CSS Modules je Baustein, React Aria
  Components, CSP mit zwei Hashes für die Styles von React Aria.
- **PR #4** (Abschluss S1, Planung des Schnitts für S1b) ist bei Planungsbeginn
  noch offen; dieser Branch wird nach dessen Merge auf `main` umgesetzt.

## Zielbild (Arbeitsannahme)

- **Hauptnutzer:** Plattform- und Ops-Engineers, die unter Zeitdruck eine kaputte
  Chain oder Vault-Ausgabe verstehen wollen („warum vertraut der Client dem
  nicht?“).
- **Zweitnutzer:** PKI-Verantwortliche, die Zertifikate im Detail prüfen.
- **Nutzung:** am Desktop, oft neben Terminal und Editor, mit eingefügtem Text aus
  der Vault-CLI.
- **Folgerungen:** Status in Sekunden erfassbar (was ist kaputt, wo?); hohe
  Informationsdichte, ohne laut zu wirken; technische Werte (Fingerprints,
  Seriennummern, DNs) exakt lesbar und kopierbar; Fachbegriffe englisch.

## Richtung C „Präzisionswerkzeug“

Vorbild sind Inspektoren in macOS-Werkzeugen (Schlüsselbund, Xcode), umgesetzt
mit den Grundsätzen aus `apple-design`.

- **Grundgefühl:** hell zuerst, dunkel gleichwertig gestaltet; ruhige Flächen;
  Hierarchie über Schriftgewicht und -größe statt über Rahmen; Farbe fast nur für
  Status.
- **Palette (Ausgangswerte hell, der Kontrasttest entscheidet die endgültigen
  Werte):** Weiß `#FFFFFF`, Fläche `#F2F3F5`, Text `#1C1D21`, Sekundär `#6B6F78`,
  Indigo `#3A43C8` für Auswahl und Fokus. Die dunkle Palette wird eigens
  abgeleitet (Aufgabe 4), nicht durch Umkehren.
- **Schrift:** Instrument Sans (variabel) für die Bedienung, Fragment Mono für
  Werte.
- **Material:** durchscheinende Flächen nur über scrollendem Inhalt (S-01b-15).
- **Das eine markante Element:** Die Chain erscheint als typografisches
  Rückgrat, eine senkrechte Linie mit großen Namen von Root bis Leaf; der Status
  sitzt als kleine Marke an der Linie. Alles andere bleibt zurückhaltend.
- **Dichte:** mittel bis luftig; Werte, die man selten braucht, liegen hinter
  Aufklappern.

Verworfen: A „Sicherheitsdruck“ (Papier, Tinte, Siegel, Guilloché-Rosette je
Zertifikat) und B „Leitstand“ (Cockpit-Anzeigen, B612, Farbkonvention der
Luftfahrt mit Magenta als Auswahl). Die Steckbriefe stehen in `docs/design/README.md`.

## Entscheidungen

| # | Entscheidung | Begründung |
| --- | --- | --- |
| S-01b-1 | Voller Scope aus dem Sprint-Schnitt in einem Sprint, einschließlich der Mockups aller Hauptansichten | S2 bis S6 bauen gegen eine feste Vorlage |
| S-01b-2 | Branch `sprint/01b-gestaltung`, abgezweigt von `chore/sprint-01-close-out`, nach dem Merge von PR #4 auf `main` umgesetzt; Dokument `sprint-01b-gestaltung.md`, Entscheidungen `S-01b-N`; Planungsdokument als erster Commit, Push und Draft-PR nach Freigabe (wie S-01-3) | gleiche Arbeitsweise wie S1 |
| S-01b-3 | Zielbild wie im Abschnitt „Zielbild“ als Arbeitsannahme; U11 bleibt formal offen | S1b braucht eine Annahme, U11 ist erst vor v1 fällig |
| S-01b-4 | Die Informationsarchitektur bleibt fest (Architektur 2.4, S-01-10): links Eingabe/Bestand, Mitte Graph, rechts Details/Abgleich, unten Befunde, gekoppelte Auswahl, Desktop zuerst, unter etwa 1000 px untereinander. Variieren dürfen nur Proportionen und Gewichtung der Bereiche | Gestalt und Aufbau nicht zugleich ändern |
| S-01b-5 | Richtung C „Präzisionswerkzeug“ gewählt, anhand von drei Steckbriefen in der Planung; A und B werden nicht gebaut. Zwischenabnahme im Browser, sobald Tokens und Referenzbildschirm in C stehen, vor den übrigen Bausteinen und Mockups | Projektinhaber hat entschieden; der frühe Prüfpunkt bleibt erhalten |
| S-01b-6 | Galerie aus echtem Code: eigener Vite-Einstieg (`apps/web/design/`), eigener Build nach `dist-design/`, dieselbe CSP aus `security-headers.ts`, nicht im Docker-Image. Seiten für Bausteine (alle Zustände), Referenzbildschirm und Mockups; zusätzlich PNGs in `docs/design/mockups/` | Mockups und Wirklichkeit laufen nicht auseinander; CSP-Tauglichkeit mitbewiesen; ansehbar ohne Build |
| S-01b-7 | Selbst gehostete Schriften: `@fontsource-variable/instrument-sans` und `@fontsource/fragment-mono`, nur Teilmengen Latin und Latin Extended, als WOFF2 unter `/assets/`. OFL-1.1 kommt in die Lizenzliste; der Lizenzsammler erfasst Schriftdateien. Fragment Mono gibt es nur in Regular: Werte stehen immer in Regular, Hervorhebung über Beschriftung in Instrument Sans, Farbe oder Fläche. Größe im Größenbericht. **Ändert S-01-10** (Systemschriften) | gleiches Erscheinungsbild auf allen Systemen, exakt lesbare Werte; `font-src 'self'` bleibt |
| S-01b-8 | Icons: `@phosphor-icons/react` (MIT), einzeln importiert, für allgemeine Symbole und Status; sechs Rollen-Symbole (Root, Intermediate, Leaf, CSR, Key, Platzhalter) selbst gezeichnet auf demselben Raster. Fügt Phosphor `<style>`-Elemente ein, werden alle Icons selbst gezeichnet | Lucide wirkt nach Standard-Look; PKI-Rollen hat keine Bibliothek |
| S-01b-9 | Visuelle Regressionstests: Playwright `toHaveScreenshot` auf Gerüst und Galerie, nur Chromium, hell und dunkel, kleine Toleranz für Kantenglättung. Baselines entstehen im offiziellen Playwright-Container (per Digest gepinnt), lokal wie in der CI; Skripte `pnpm visual` und `pnpm visual:update`; neuer CI-Job `visual`, als Pflicht-Check vorgeschlagen (Eintrag im Ruleset durch den Projektinhaber) | gleiche Pixel auf macOS und Linux; Gestaltung bleibt über S2–S6 stabil |
| S-01b-10 | Acht Statuszustände mit Farbe, Symbol und Text: Fehler, Warnung, Hinweis, in Ordnung, nicht prüfbar, Platzhalter/fehlend, läuft bald ab, Private Key geladen. „Nicht prüfbar“ und „Platzhalter“ sind neutral, nicht rot | „nicht prüfbar“ ist nicht „ungültig“ (E10); Ampel und Key-Warnung brauchen eigene Stufen |
| S-01b-11 | Beispieldaten handgemacht und typisiert gegen die Snapshot-Typen des Kerns, wo es sie gibt, sonst gegen lokale Typen der Galerie; erfunden, aber plausibel (`example.com`, „Example Corp Issuing CA 2“); Extremfälle: sehr lange DNs, 40 SANs, Bidi- und Steuerzeichen, Bundle mit 50 Zertifikaten. Keine Daten echter Systeme | realistische Mockups ohne Vorziehen des Korpus-Generators |
| S-01b-12 | Ablage unter `docs/design/`: `README.md` (Zielbild, Prinzipien, Richtung C mit verworfenen Steckbriefen, Token-Übersicht, Bausteine), `mockups/*.png`. Verweise in den Abschnitten S2–S6 von `sprint-schnitt.md` und als Pflichtzeile „Gestaltungsreferenz“ in `_vorlage.md`. Gestaltungsprinzipien als E18 in die Architektur | die Sprintdokumente S2–S6 gibt es noch nicht; Prinzipien gelten über den Sprint hinaus |
| S-01b-13 | Basisbausteine: Panel, Statusabzeichen (Symbol und Text), Rollen-Abzeichen, Tabelle, Liste, Buttons, Umschalter, Segmented Control/Tabs, Dialog, Tooltip, Kopieren-Schaltfläche mit Rückmeldung, Hinweisbanner, Ladezustand, Leer- und Fehlerzustand, Fingerprint (gruppiert), Seriennummer hex/dezimal, DN nach RDNs, Datum absolut mit relativer Angabe, Markierung unsicherer Zeichen. React Aria Components, wo es einen passenden Baustein gibt | alles, was S2–S6 wiederholt brauchen |
| S-01b-14 | Bewegung nur als Antwort auf Handlungen: Auswahl wechseln (kurze Hervorhebung in den anderen Bereichen), Dialog und Aufklapper öffnen, Kopieren bestätigen, Ladezustand erst nach etwa 300 ms. 120–200 ms, Ease-out; keine Eingangsanimationen, keine Hover-Effekte auf jeder Zeile; nur CSS-Transitions, keine Animationsbibliothek; Dauern und Kurven als Tokens; bei `prefers-reduced-motion` nur Überblenden oder nichts | Bewegung zeigt, was sich geändert hat; Federn mit Geschwindigkeitsübergabe erst bei Gesten in S5 |
| S-01b-15 | Material: `backdrop-filter` nur für Flächen über scrollendem Inhalt (Kopfzeile, klebende Bereichsköpfe), nie zwei durchscheinende Flächen übereinander; `prefers-reduced-transparency` → deckend; `prefers-contrast: more` → deckend mit deutlichen Rahmen. Typografie: Laufweite je Größe (groß enger, klein leicht weiter), Abstände in `rem` | Lesbarkeit; Systemeinstellungen der Nutzer gelten |
| S-01b-16 | Wortmarke in Instrument Sans plus einfaches Signet aus dem Motiv der Richtung (Rückgrat), das auch als Favicon in 16 px funktioniert; kein aufwendiges Logo. **Ändert S-01-10** (nur Schriftzug) | Wiedererkennung im Tab und in der Kopfzeile |
| S-01b-17 | Zugänglichkeit über axe hinaus: Nicht-Text-Kontrast 3:1 für Statussymbole, Rahmen von Bedienelementen und Fokusring (WCAG 1.4.11); die acht Statuszustände bleiben in einer Simulation von Deuteranopie und Protanopie unterscheidbar; hell und dunkel gleichwertig. Ein Unit-Test rechnet die Kontraste der Token-Paare nach (Text 4.5:1, Nicht-Text 3:1) | axe prüft nur einen Teil von WCAG AA |
| S-01b-18 | Das Gerüst bekommt die neue Gestalt: Kopfzeile, Bereiche, „Über“-Dialog, Secure-Context-Seite, Worker-Fehlerbanner. Leerzustände erklären, was dort erscheinen wird; der Eingabebereich sieht noch nicht wie eine Ablagefläche aus | eine Ablagefläche ohne Funktion wäre irreführend; Ablegen kommt in S2 |
| S-01b-19 | Mockups, je hell und dunkel in 1440 × 900: (1) erster Start, (2) Eingabe mit Erkennungs-Zusammenfassung und Key-Warnung, (3) Bestand mit Laufzeit-Ampel, (4) Detailansicht eines Zertifikats, (5) Chain-Graph mit Platzhalter und zwei Pfaden (Cross-Zertifikat), (6) Befundliste mit allen drei Schweregraden, (7) CSR-Abgleich, (8) Worker-Fehler, (9) extreme Daten. Dazu der Referenzbildschirm in 900 px Breite | deckt die Hauptansichten von S2–S6 und ihre Grenzfälle ab |
| S-01b-20 | Darstellungslogik (Fingerprint-Gruppierung, Seriennummer hex/dezimal, relative Datumsangabe, Markierung unsicherer Zeichen) liegt in `apps/web` mit Unit-Tests; Kopieren, Tooltip und Umschalter mit Komponententests im Browser-Modus; axe auf jeder Galerie-Seite | Präsentation gehört nicht in den Kern; ob unsichere Zeichen zusätzlich ein Befund werden, entscheidet S3 |
| S-01b-21 | Die aus dem Fingerprint berechnete Rosette aus Richtung A wird nicht übernommen; sie kommt als Idee in die Vorausschau der Architektur und wird bei S5 neu geprüft | passt nicht zur Zurückhaltung von C; die gekoppelte Auswahl übernimmt das Wiedererkennen |

### Versionen

Stand 07.12.2026; beim Anlegen erneut geprüft und exakt gepinnt. Die Schriftpakete
stehen auf 5.3.0, weil 5.3.1 erst am 06.12.2026 erschien und die
Mindestwartezeit von pnpm (`minimumReleaseAge`) noch nicht erfüllt; eine
Ausnahme in `pnpm-workspace.yaml` wurde bewusst nicht eingetragen.

| Paket | Version | Lizenz |
| --- | --- | --- |
| `@fontsource-variable/instrument-sans` | 5.3.0 | OFL-1.1 |
| `@fontsource/fragment-mono` | 5.3.0 | OFL-1.1 |
| `@phosphor-icons/react` | 2.1.10 | MIT |
| Playwright-Container für Baselines | passend zu Playwright 1.65.2, per Digest | Apache-2.0 |

## Aufgaben

1. **Planungsdokument** als erster Commit auf `sprint/01b-gestaltung`; Statustabelle
   in `docs/sprints/README.md`.
2. **Abhängigkeiten und Lizenzen:** Schriften und Phosphor exakt gepinnt; OFL-1.1
   in `allowedLicenses`; der Lizenzsammler nimmt Schriftdateien in
   `THIRD-PARTY-NOTICES.txt` auf; Prüfung, dass Phosphor keine Styles einfügt.
3. **Galerie-Einstieg:** `apps/web/design/` mit eigenem Vite-Build nach
   `dist-design/`, dieselbe CSP und dieselben Header in `vite preview`; Skripte
   `pnpm design` und `pnpm design:build`; nicht im Docker-Image.
4. **Tokens C:** `tokens.css` neu, hell und dunkel: Farben mit acht
   Statuszuständen, Typo-Skala mit Laufweite je Größe, Abstände, Radien,
   Schatten, Material, Dauern und Kurven; Kontrasttest der Token-Paare; Prüfung
   der Statusfarben in der Simulation von Farbfehlsichtigkeit.
5. **Referenzbildschirm** in der Galerie: Vault-Bundle mit Fehler, Warnung,
   Platzhalter und ausgewähltem Zertifikat, hell und dunkel.
   **Zwischenabnahme** durch den Projektinhaber im Browser.
6. **Basisbausteine** nach S-01b-13 mit Galerie-Seiten in allen Zuständen,
   Unit- und Komponententests (S-01b-20); sechs Rollen-Symbole.
7. **Gerüst umstellen** (S-01b-18): Kopfzeile mit Wortmarke und Signet, Favicon,
   Bereiche, Leerzustände, „Über“-Dialog, Secure-Context-Seite, Worker-Fehlerbanner;
   Texte DE/EN.
8. **Mockups** nach S-01b-19 mit Beispieldaten (S-01b-11); Belastungsprobe mit
   `break-ui`, Feinschliff mit `emil-design-eng`; PNGs nach `docs/design/mockups/`.
9. **Visuelle Regressionstests** (S-01b-9): Playwright-Projekt `visual`, Baselines
   im Container, Skripte, CI-Job `visual`.
10. **Doku** nach der Tabelle „Doku-Update-Pflicht“.
11. **Endabnahme** im Browser durch den Projektinhaber; „Ergebnis“ in diesem
    Dokument.

## Tests und Korpus

- Keine Korpusfälle.
- Unit (Node): Kontraste der Token-Paare; Fingerprint-Gruppierung, Seriennummer
  hex/dezimal, relative Datumsangabe, Markierung unsicherer Zeichen;
  Lizenzprüfung mit OFL-1.1.
- Komponenten (Vitest-Browser-Modus): Kopieren mit Rückmeldung, Tooltip,
  Umschalter, Segmented Control; bestehende Tests des Gerüsts bleiben grün.
- E2E (drei Browser): bestehende Tests; axe ohne Verstöße auf Gerüst und jeder
  Galerie-Seite, hell und dunkel; keine CSP-Verstöße mit Schriften und Icons;
  Schriften werden von `'self'` geladen.
- Visuell (Chromium im Container): Gerüst und Galerie-Seiten, hell und dunkel.

## Im Sprint zu prüfen

| Prüfung | Ausweg, falls nein |
| --- | --- |
| Fügt `@phosphor-icons/react` keine `<style>`-Elemente ein? | alle Icons selbst zeichnen (S-01b-8) |
| Erfasst `rollup-plugin-license` Pakete, die nur per CSS importiert werden (Fontsource)? | Schriftpakete im Sammler ausdrücklich ergänzen |
| Bekommen Schriftdateien unter `/assets/` dieselben Header und passende Cache-Regeln von nginx? | Regel in `default.conf` ergänzen |
| Sind Screenshots mit `backdrop-filter` und variabler Schrift im Container stabil? | Toleranz je Seite anheben oder Material in Screenshot-Tests deckend schalten |
| Lässt sich die Galerie mit derselben CSP bauen und ausliefern, ohne den Haupt-Build zu ändern? | eigene Vite-Konfiguration mit gemeinsamem Header-Plugin |

## Doku-Update-Pflicht

| Datei | Änderung | Wann |
| --- | --- | --- |
| `docs/sprints/README.md` | Stand von S1b | jetzt und nach der Umsetzung |
| `docs/design/README.md` | neu: Zielbild, Prinzipien, Richtung C, verworfene Steckbriefe A und B, Token-Übersicht, Bausteine, Mockups | Umsetzung |
| `docs/design/mockups/` | PNGs der Mockups hell und dunkel | Umsetzung |
| `docs/architektur/README.md` | E18 Gestaltungsprinzipien; Technik: Schriften und Icons statt Systemschriften (S-01-10 geändert); Projektstruktur `apps/web/design/`; Vorausschau: Rosette aus dem Fingerprint (S-01b-21) | Umsetzung |
| `docs/sprints/sprint-schnitt.md` | S1b: Richtung in der Planung gewählt; Gestaltungsreferenz in den Abschnitten S2–S6; offener Punkt S-01-10 als entschieden markiert | Umsetzung |
| `docs/sprints/_vorlage.md` | Pflichtzeile „Gestaltungsreferenz“ | Umsetzung |
| `docs/README.md` | Verweis auf `docs/design/` | Umsetzung |
| `AGENTS.md`, `CONTRIBUTING.md` | Befehle `pnpm design`, `pnpm design:build`, `pnpm visual`, `pnpm visual:update`; Hinweis auf `docs/design/` als Gestaltungsreferenz (englisch) | Umsetzung |
| dieses Dokument | Abschnitt „Ergebnis“ | nach der Umsetzung |

## Abnahme

- [x] Richtung C ist mit Zielbild und Prinzipien in `docs/design/README.md` dokumentiert; E18 steht in der Architektur.
- [x] Tokens und Basisbausteine sind umgesetzt; das Gerüst nutzt sie in hell und dunkel, mit eigener Wortmarke, Signet und Favicon.
- [x] Die neun Mockups und die schmale Ansicht liegen als Galerie und als PNG hell und dunkel im Repository und sind in `sprint-schnitt.md` (S2–S6) und in `_vorlage.md` verlinkt.
- [x] axe-core ohne Verstöße auf Gerüst und Galerie; Kontrasttest der Token-Paare grün (Text 4.5:1, Nicht-Text 3:1); Statuszustände in der Simulation von Farbfehlsichtigkeit unterscheidbar.
- [x] CSP unverändert streng: keine externen Ressourcen, keine neuen Hashes; Schriften kommen von `'self'`.
- [x] Der Job `visual` ist grün und als Pflicht-Check vorgeschlagen.
- [x] Der Projektinhaber hat Gerüst und Mockups im Browser gesehen und freigegeben (07.12.2026).

## Ergebnis

Umgesetzt am 07.12.2026 auf `sprint/01b-gestaltung`, PR #5. Zwischenabnahme
des Referenzbildschirms und Endabnahme am 07.12.2026 bestanden; PR #5 ist
gemergt. Lokal grün: Lint, Typen,
Lint-Probe, 155 Unit-, Korpus- und Komponententests, E2E in drei Browsern
(bis auf die bekannte R1-Ausnahme von WebKit auf macOS), 41 Screenshot-Tests.

### Ergebnisse der Prüfungen

| Prüfung | Ergebnis |
| --- | --- |
| Fügt `@phosphor-icons/react` `<style>`-Elemente ein? | nein; reine SVGs mit Attributen. Die kurzen Namen (`Info`) gelten als veraltet, genutzt werden die mit `Icon`-Endung |
| Erfasst `rollup-plugin-license` Pakete, die nur per CSS kommen? | nein. Ein eigenes Plugin ordnet CSS- und Schriftdateien aus `node_modules` ihrem Paket zu, prüft die Lizenz und ergänzt die Drittlizenzen |
| Bekommen Schriften unter `/assets/` dieselben Header? | ja, über die bestehende `location /assets/` mit Cache „immutable“ |
| Sind Screenshots mit Material und variabler Schrift stabil? | ja, zweimal hintereinander ohne Abweichung; Toleranz 0,2 % der Pixel |
| Galerie mit derselben CSP ohne Änderung am Haupt-Build? | ja; das CSP-Meta-Tag ist ein eigenes Plugin für beide Builds |

### Abweichungen vom Plan

- **Schriftpakete 5.3.0 statt 5.3.1:** 5.3.1 erschien am 06.12.2026 und unterschritt
  die Mindestwartezeit von pnpm; eine Ausnahme wurde nicht eingetragen.
- **Galerie-Ausgabe** `apps/web/dist/design` statt `dist-design/`, passend zu
  `dist/site`.
- **Mockup-Bilder sind die Baselines** der Screenshot-Tests
  (`docs/design/mockups/`), statt Kopien daneben. So laufen Doku und Test nicht
  auseinander. Dazu kam ein zehntes Bild: die Detailansicht bei den Erweiterungen.
- **Fragment Mono über die FontFace-API:** Fontsource deklariert die Schrift
  ohne `unicode-range`; jede Datei beanspruchte alle Zeichen, und WebKit lud die
  falsche. Alle vier Schriftdateien werden beim Start geladen. Sonst gäbe es
  Anfragen nach dem Laden, und eine nachgeladene Latin-Extended-Datei verriete
  dem Server, welche Zeichen eine Eingabe enthält.
- **Fußnote 13,5 px statt 13 px, Gewicht 440 statt 420:** In den Linux-Bildern
  verschwand der kleine Punkt von Instrument Sans fast; `api.example.com` las
  sich wie `apiexample.com`. Captions stehen nie unter Gewicht 520.
- **Statusfarben** weichen von den Ausgangswerten der Planung ab: Mit diesen waren
  Fehler und Warnung bei Deuteranopie nicht zu unterscheiden.
- **Screenshot-Tests lokal unter `linux/amd64`:** Die CI rendert auf amd64; auf
  Apple Silicon rasterte Skia unter arm64 Text minimal anders. Der Runner
  emuliert deshalb amd64 (etwa eine Minute statt zehn Sekunden).
- **Bausatz statt fertiger Ansichten:** Rückgrat, Detailansicht, Befundliste und
  Eingabekarte liegen als Mockup-Bausatz in `apps/web/design/kit/`; S2 bis S6
  übernehmen sie. Das Layout der Arbeitsfläche wurde zur Komponente `Workspace`.
- **Belastungsprobe und Feinschliff** liefen über den Mockup 09 mit Extremdaten
  und die Durchsicht aller Bilder, nicht über eigene Aufrufe der Skills
  `break-ui` und `emil-design-eng`.

### Unterwegs behobene Fehler

- Das Theme wurde erst nach dem ersten Bild gesetzt; dunkle Nutzer sahen kurz
  hell, und ein a11y-Test maß Kontraste mitten im Übergang.
- Unsichtbare Statustexte für Screenreader (`position: absolute`) entkamen den
  scrollenden Bereichen und machten die Seite bis zu dreimal so hoch. Bereiche
  sind jetzt positioniert; ein Test prüft, dass die Seite nie scrollt.
- Bei `prefers-reduced-motion` liefen endlose Animationen in 0,01 ms im Kreis;
  jetzt laufen sie genau einmal.
- Der Bestand bewegte mit den Pfeiltasten nur den Fokus, nicht die Auswahl.

### Offen

- Pflicht-Check `visual` im Ruleset für `main` eintragen (Projektinhaber); beim
  Abschluss des Sprints standen dort nur `lint`, `unit`, `image` und `e2e`.
- Das Haupt-Bundle wuchs von 324 kB auf 376 kB (React-Aria-Bausteine, Phosphor);
  dazu 80 kB Schriften. Es gibt kein Limit, der Größenbericht weist es aus.
- Mittlere Auslassung langer Hostnamen in Listen (`very-long…example.com`)
  wäre besser als das Abschneiden am Ende; das gehört in S2 oder S3.
