# Sprint 01: Fundament

Stand: 07.12.2026 · abgeschlossen

## Ziel

Nach diesem Sprint gibt es ein leeres, aber vollständig abgesichertes Gerüst:
Build, Tests, CI, Container mit CSP und Sicherheits-Headern, Worker, Sprachen
und Theme. Jeder weitere Sprint arbeitet danach nur noch fachlich.

## Scope

| Im Sprint | Nicht im Sprint |
| --- | --- |
| pnpm-Workspace mit `packages/core`, `apps/web`, `tools/corpus-gen`; TypeScript, ESLint, Prettier, Vitest, Playwright | jede fachliche Erkennung und jedes Parsen (ab S2) |
| Kern-Gerüst: Typen von Datenmodell und Snapshot, Gerüst des Befundkatalogs, öffentliche API mit Platzhalter | Dropzone und Paste-Feld (S2) |
| Oberfläche: Rahmen mit Platzhalter-Bereichen, i18n DE/EN, Theme, Secure-Context-Seite, „Über“-Dialog | Trusted Types (v1) |
| Worker mit Nachrichtenprotokoll, Übergabe von `File`-Objekten, Timeout und Neustart | Signieren der Images mit cosign (v1) |
| CSP aus einer Quelle (Meta-Tag und nginx-Snippet), nginx-Konfiguration, Dockerfile | Prüfung auf reproduzierbaren Build (S6) |
| Korpus-Gerüst: Schema, Test-Runner, Smoke-Fall, Generator-Grundgerüst, Testschlüssel | Mindestwert für Testabdeckung (ab S2) |
| E2E-Tests in drei Browsern gegen den Container, inklusive R1 und axe-core | |
| GitHub Actions, Dependabot, Ruleset für `main`, Sicherheitsfunktionen von GitHub | |
| Lizenzdateien, SPDX-Köpfe, Drittlizenzen, `SECURITY.md`, `CONTRIBUTING.md`, `AGENTS.md`, `CLAUDE.md` | |

Bezug zu den Anforderungen: Leitprinzipien 1 und 6, nicht-funktionale
Anforderungen Datenschutz, Betrieb, Browser, Sprache, Bedienung, Lizenz,
Entwicklung. Keine Befundcodes.

## Vorab geprüft

- Architektur und Sprint-Schnitt gelten unverändert.
- **Node:** Node 26 ist seit Oktober 2026 die aktive LTS-Version („Lithium“), Node
  24 ist in der Wartung. Im Image `node:26-alpine` fehlt Corepack; im Image
  `node:24-alpine` ist es noch enthalten.
- **TypeScript:** 7.0.2 ist die neue native Version ohne stabile JavaScript-API.
  typescript-eslint 8.74 verlangt TypeScript `>=4.8.4 <6.1.0`.
- **Lokal:** Node 26.13.0 ist installiert, gebraucht wird 26.14.0. pnpm 10.26.2
  aus Homebrew lädt die gepinnte Version selbst nach. Die vorhandenen
  Playwright-Browser gehören zu älteren Playwright-Versionen.
- Offene Punkte für diesen Sprint: W6 (hier entschieden, S-01-11) und R1 (wird im
  Sprint geprüft, S-01-22).

## Entscheidungen

| # | Entscheidung | Begründung |
| --- | --- | --- |
| S-01-1 | Voller Scope aus dem Sprint-Schnitt in einem Sprint | jedes Teil wird ab S2 sofort gebraucht |
| S-01-2 | Branch `sprint/01-fundament`, PR nach `main`, „Rebase and merge“ als einzige Merge-Art; Ruleset: nur per PR, Pflicht-Checks aus S-01-23, kein Force-Push, kein Löschen, kein Pflicht-Review. Gemergt wird vom Projektinhaber, nie von Claude | lineare Historie mit allen Commits; `main` immer grün |
| S-01-3 | Planungsdokument ist der erste Commit auf dem Branch; nach Freigabe Push und sofort ein Draft-PR; am Ende „Ready for review“ | CI läuft ab dem ersten Push mit |
| S-01-4 | Node 26.14.0 in `.nvmrc` und im Image-Digest; pnpm im Dockerfile per `npm install -g pnpm@<exakt>`, in der CI per `pnpm/action-setup` | aktive LTS bis etwa Oktober 2027; ohne Corepack im Image |
| S-01-5 | TypeScript 6.0.3; Wechsel auf 7, sobald typescript-eslint ihn unterstützt | ESLint mit Typinformationen |
| S-01-6 | Werkzeuge wie in der Tabelle „Versionen“; alle Versionen exakt in `package.json`, ohne `^`; Prettier mit Standardeinstellungen | Updates nur bewusst über Dependabot-PRs |
| S-01-7 | `packages/core` mit `lib` ohne DOM; WebCrypto als `SubtleCrypto` übergeben; `eslint-plugin-boundaries`: Web nutzt nur die öffentliche API des Kerns, der Kern nichts aus Web; Kern ohne eigenen Build; `erasableSyntaxOnly` im ganzen Repository | Kern läuft gleich in Node, Worker und Tests; Generator-Skripte laufen direkt mit Node |
| S-01-8 | Komponententests im Browser-Modus von Vitest (Playwright, Chromium); die drei Browser decken die E2E-Tests ab | Worker, WebCrypto und CSS sind echt |
| S-01-9 | React Aria Components für zugängliche Bausteine, eigene CSS Modules, Zustand als Store | Tastatur und Screenreader aus der Bibliothek; keine `<style>`-Injection |
| S-01-10 | Desktop zuerst: drei Spalten, Befundleiste darunter, unter etwa 1000 px untereinander; Systemschriften; neutrale Palette; Status immer mit Symbol und Text; Schriftzug „PKI Inspector“ und SVG-Favicon | WCAG AA, keine Schriftdateien, kein Logo-Aufwand |
| S-01-11 | Theme System/Hell/Dunkel, Standard System; Sprache zunächst aus dem Browser (`de*` → Deutsch, sonst Englisch); beide in `localStorage`, sonst nichts. **Entscheidet W6** | Komfort ohne PKI-Daten im Speicher |
| S-01-12 | Dateien gehen als `File`-Objekte an den Worker; eingefügter Text wird übertragen und das Feld geleert; 10 s je Befehl, danach Worker beenden, neu starten, Bestand leer, Meldung nennt die auslösende Eingabe; kein automatisches Neueinspielen | Haupt-Thread hält keine Kopien von Eingaben (E2) |
| S-01-13 | Ohne Secure Context startet die App nicht und zeigt eine ganzseitige Erklärung DE/EN | ohne WebCrypto gibt es weder Signaturen noch Fingerprints |
| S-01-14 | CSP in einem TypeScript-Modul; Vite-Plugin schreibt das Meta-Tag nur im Produktions-Build; der Build erzeugt das nginx-Snippet (nicht committet); ein Test vergleicht beide; Dev-Server ohne CSP; E2E immer gegen Produktions-Build; Trusted Types erst in v1 | eine Quelle, kein Auseinanderlaufen; HMR braucht Inline-Skripte |
| S-01-15 | Image für amd64 und arm64 auf `nginxinc/nginx-unprivileged:1.30.6-alpine` (stable), per Digest gepinnt; `HEALTHCHECK`; OCI-Labels; PRs bauen nur; `main` → `:main`, `:sha-<kurz>`; Tag `vX.Y.Z` → `:X.Y.Z`, `:X.Y`, `:latest`; Paket öffentlich | läuft auf Servern und auf Apple Silicon |
| S-01-16 | Actions per Commit-SHA gepinnt; Dependabot wöchentlich, gruppiert, für npm, Docker und Actions; SBOM und Provenance-Attestierung per Buildx; auf GitHub: Secret Scanning mit Push Protection, Dependabot-Alerts, CodeQL-Standardeinrichtung, Private Vulnerability Reporting | Lieferkette nachvollziehbar (Leitprinzip 6) |
| S-01-17 | Conventional Commits auf Englisch, ohne Claude-Attribution | lesbare Historie, spätere Release Notes |
| S-01-18 | Copyright-Inhaber „The PKI Inspector Authors“ | neutral, ohne Klarnamen |
| S-01-19 | SPDX-Kopf `// SPDX-License-Identifier: Apache-2.0` in jeder Quelldatei, von ESLint geprüft; `THIRD-PARTY-NOTICES.txt` aus dem Build, ausgeliefert mit der App; „Über“-Dialog mit Version, Commit, Quellcode-Link, Lizenz, Drittlizenzen | Nachvollziehbarkeit des laufenden Builds |
| S-01-20 | `SECURITY.md`, `CONTRIBUTING.md`, `AGENTS.md`, `.editorconfig`, alle englisch; `CLAUDE.md` enthält nur `@AGENTS.md`; keine CLA, kein DCO | eine Quelle für Konventionen; Apache 2.0 regelt Beiträge |
| S-01-21 | `corpus/case.schema.json` für `case.json`, Prüfung mit ajv im Test; ein Smoke-Fall (leere Eingabe → leerer Snapshot); Testschlüssel einmal erzeugt und unter `corpus/keys/` committet, vom Generator wiederverwendet | Editor-Unterstützung; stabile SKIs und Fingerprints |
| S-01-22 | R1 als dauerhafter E2E-Test in drei Browsern mit festen Testvektoren: Verifikation RSA PKCS#1 v1.5 und PSS, ECDSA P-256/384/521, Ed25519; Import eines EC-Keys in PKCS#8 ohne Public Key; SHA-1 und SHA-256. Fällt ein Browser durch, Ersatz aus `@noble/curves` genau dafür | Browser-Updates fallen sofort auf |
| S-01-23 | CI-Jobs: `lint` (ESLint, `prettier --check`, `tsc -b`), `unit` (Kern in Node, Komponenten im Browser-Modus), `image` (amd64 bauen, mit `--read-only` starten, Header prüfen, Größenbericht, Image als Artefakt), `e2e` (Matrix Chromium/Firefox/WebKit gegen den Container), `publish` (nur `main` und Tags; beide Plattformen, SBOM, Provenance). Pflicht-Checks: `lint`, `unit`, `image`, `e2e` | E2E mit echtem nginx und echten Headern |
| S-01-24 | Lokal laufen E2E wahlweise gegen den Container oder `vite preview`; `vite preview` setzt dieselben Header aus derselben Quelle | schnelle Rückmeldung beim Entwickeln |
| S-01-25 | Größenbericht in der Zusammenfassung des Actions-Laufs, kein Bot-Kommentar; Prüfung auf reproduzierbaren Build in S6 | – |
| S-01-26 | Version `0.0.0` bis zum MVP; Commit-Hash beim Build eingesetzt; Tag `v0.1.0` in S6; Release Notes automatisch von GitHub, kein Changelog-Werkzeug | – |
| S-01-27 | Englischer Katalog der UI-Texte ist die Referenz; fehlende oder überzählige deutsche Schlüssel brechen die Typprüfung; später ebenso für Befundtexte | Code ist englisch |
| S-01-28 | Abdeckung in S1 nur berichtet; ab S2 Mindestwert 90 % Zeilen für `packages/core`; kein Mindestwert für die Oberfläche | Kern ist reine Logik mit Korpus-Tests |
| S-01-29 | axe-core (`@axe-core/playwright`) prüft jede Ansicht gegen WCAG AA, hell und dunkel; jeder Verstoß bricht den Test | Kontrastfehler fallen sofort auf |
| S-01-30 | Lokal werden Node 26.14.0 per `nvm install` und die Browser für Playwright 1.65 installiert; andere Node-Versionen und globale Konfiguration bleiben unverändert | Voraussetzung für Tests |

### Versionen

Stand 07.12.2026; beim Anlegen erneut geprüft und exakt gepinnt.

| Werkzeug | Version |
| --- | --- |
| Node | 26.14.0 |
| pnpm | 12.26.0 |
| TypeScript | 6.0.3 |
| Vite / `@vitejs/plugin-react` | 8.4.1 / 6.3.1 |
| React / React DOM | 19.3.1 |
| Vitest / `@vitest/browser-playwright` | 5.1.2 |
| Playwright | 1.65.2 |
| ESLint / typescript-eslint / `eslint-plugin-boundaries` | 10.16.0 / 8.74.0 / 7.4.5 |
| Prettier | 3.10.2 |
| Zustand | 5.1.0 |
| React Aria Components | 1.23.0 |
| `rollup-plugin-license` | 3.7.2 |
| ajv | 8.20.0 |
| `@axe-core/playwright` | 4.14.1 |
| Basis-Images | `node:26-alpine`, `nginxinc/nginx-unprivileged:1.30.6-alpine` |

## Aufgaben

1. **Workspace und Werkzeuge:** `package.json` (Workspace-Wurzel, Skripte,
   `packageManager`), `pnpm-workspace.yaml`, `.nvmrc`, `.editorconfig`,
   `tsconfig.base.json` mit `strict` und `erasableSyntaxOnly`, ESLint-Konfiguration
   mit typescript-eslint, `eslint-plugin-boundaries` und SPDX-Prüfung, Prettier,
   `.gitignore` ergänzen.
2. **Kern-Gerüst:** Typen aus dem [Datenmodell](../architektur/datenmodell.md)
   (Eingaben, Fragmente, Objekte, Graph, Abgleich, Befunde, Snapshot); Gerüst des
   Befundkatalogs mit Texten DE/EN; öffentliche API mit Platzhalter-Analyse, die
   einen leeren Snapshot liefert; `SubtleCrypto`-Übergabe; Test zur
   Katalog-Abdeckung.
3. **Oberfläche:** Vite und React; Rahmen mit Platzhalter-Bereichen; i18n mit
   englischem Referenzkatalog; Theme mit Design-Tokens; Store; Secure-Context-Seite;
   „Über“-Dialog mit Version, Commit und Drittlizenzen.
4. **Worker:** Einstieg, typisiertes Nachrichtenprotokoll (`addInputs`,
   `removeInput`, `clear`, `setValidationTime`, `snapshot`, `progress`,
   `fatal`), Übergabe von `File`-Objekten, Timeout mit Neustart und Meldung; ein
   Testschalter, der einen hängenden Befehl simuliert.
5. **CSP und Auslieferung:** CSP-Modul, Vite-Plugin (Meta-Tag, nginx-Snippet,
   Header für `vite preview`), `deploy/nginx/default.conf`, Dockerfile mit
   gepinnten Digests und `HEALTHCHECK`, `.dockerignore`.
6. **Korpus-Gerüst:** `corpus/README.md`, `corpus/case.schema.json`,
   Korpus-Test-Runner mit ajv, Smoke-Fall, `tools/corpus-gen` mit
   Schlüsselerzeugung (RSA 2048/3072/4096, ECDSA P-256/384/521, Ed25519) und
   committeten Testschlüsseln.
7. **E2E-Tests:** Playwright gegen Container oder `vite preview`; CSP-Verstöße,
   Netzwerkanfragen nach dem Laden, Header an `index.html`, `/assets/` und
   Worker, Meta-CSP gleich Header-CSP; Sprache, Theme, Tastatur; Secure-Context-Seite
   über eine Adresse, die nicht `localhost` ist; Worker-Timeout; R1; axe-core.
8. **CI und GitHub:** Workflows mit den Jobs aus S-01-23, Actions per SHA,
   `.github/dependabot.yml`, `.github/secret_scanning.yml`; Ruleset für `main`,
   Secret Scanning mit Push Protection, Dependabot-Alerts, CodeQL, Private
   Vulnerability Reporting per `gh`.
9. **Lizenzen und Begleitdateien:** `LICENSE`, `NOTICE`, Drittlizenzen im Build,
   `SECURITY.md`, `CONTRIBUTING.md`, `AGENTS.md`, `CLAUDE.md`, README mit
   Entwicklung und Betrieb.
10. **Doku nachziehen:** offene Punkte (R1), Sprint-Übersicht, Abschnitt
    „Ergebnis“ in diesem Dokument.

## Tests und Korpus

- Korpus: Schema, Runner, ein Smoke-Fall; Testschlüssel unter `corpus/keys/`.
- Unit (Node): Platzhalter-Analyse, Katalog-Abdeckung, Validierung der Fälle,
  Vergleich Meta-CSP mit Header-CSP.
- Komponenten (Vitest-Browser-Modus): Theme- und Sprachumschaltung, Persistenz
  in `localStorage`, Secure-Context-Seite, „Über“-Dialog.
- E2E (drei Browser, gegen den Container): siehe Aufgabe 7.
- Lint-Probe: Ein absichtlich verbotener Import von Web in den Kern lässt ESLint
  fehlschlagen.

## Im Sprint zu prüfen

| Prüfung | Ausweg, falls nein |
| --- | --- |
| Läuft `rollup-plugin-license` mit Vite 8 (Rolldown)? | eigenes kleines Skript über das Lockfile |
| Gilt `paths-ignore` in `secret_scanning.yml` auch für Push Protection? | Testschlüssel einmalig per Push-Protection-Freigabe zulassen; Grund im Korpus-README |
| Lässt sich das `ghcr.io`-Paket per API öffentlich stellen? | ein Klick in den Paket-Einstellungen durch den Projektinhaber |
| R1: unterstützen alle drei Browser die Verfahren? | Ersatz aus `@noble/curves` für genau das Verfahren (S-01-22) |
| Ist `@axe-core/playwright` 4.14 mit Playwright 1.65 verträglich? | passende Version wählen |

## Doku-Update-Pflicht

| Datei | Änderung | Wann |
| --- | --- | --- |
| `docs/architektur/README.md` | Technik-Tabelle mit festgelegten Versionen und Bausteinen | mit diesem Planungsdokument |
| `docs/architektur/auslieferung.md` | Dockerfile-Skizze ohne Corepack, Multi-Arch, Healthcheck, Tags | mit diesem Planungsdokument |
| `docs/architektur/offene-punkte.md` | W6 entschieden; R1 nach Testergebnis | W6 jetzt, R1 in der Umsetzung |
| `docs/sprints/README.md` | Stand von S1 | jetzt und nach der Umsetzung |
| `README.md` | Entwicklung und Betrieb (englisch) | Umsetzung |
| `AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md`, `SECURITY.md` | neu (englisch) | Umsetzung |
| dieses Dokument | Abschnitt „Ergebnis“ | nach der Umsetzung |

## Abnahme

- [x] `docker run` startet die App, auch mit `--read-only`; Healthcheck „healthy“, läuft als uid 101. Das Multi-Arch-Image (amd64, arm64) baut der Job `publish` erst nach dem Merge.
- [x] E2E in Chromium, Firefox und WebKit gegen den Container grün: keine CSP-Verstöße, keine Netzwerkanfragen nach dem Laden (lokal auf macOS und in der CI unter Linux).
- [x] Alle Sicherheits-Header an `index.html`, an einer Datei unter `/assets/` und am Worker-Skript; Meta-CSP und Header-CSP stimmen überein.
- [x] axe-core findet in hell und dunkel keine Verstöße gegen WCAG AA, auch nicht im geöffneten „Über“-Dialog.
- [x] R1: alle Verfahren in allen drei Browsern, mit einer Ausnahme in WebKit auf macOS; der Ausweg ist festgelegt (siehe „Ergebnis“).
- [x] Sprache und Theme lassen sich umschalten und bleiben nach dem Neuladen erhalten; alles ist per Tastatur erreichbar.
- [x] Ohne Secure Context erscheint die Erklärungsseite statt der App.
- [x] Ein hängender Worker-Befehl führt zu Neustart und verständlicher Meldung (Test mit echtem Worker und verkürztem Timeout).
- [x] Der „Über“-Dialog zeigt Version, Commit und Drittlizenzen; `THIRD-PARTY-NOTICES.txt` wird ausgeliefert.
- [x] Korpus-Runner mit Schema-Prüfung und Smoke-Fall grün; Test zur Katalog-Abdeckung läuft.
- [x] ESLint verhindert Imports von Web in den Kern, fehlende SPDX-Köpfe und `dangerouslySetInnerHTML`; `pnpm lint:probe` belegt es in der CI.
- [x] CI auf dem PR grün.
- [x] Nach dem Merge: Image öffentlich in `ghcr.io` mit `:main` und `:sha-<kurz>`, für amd64 und arm64, mit SBOM und Provenance; anonym abrufbar.
- [x] Ruleset für `main`, Secret Scanning mit Push Protection, Dependabot-Alerts und Private Vulnerability Reporting sind aktiv.
- [x] Nach dem Merge: CodeQL-Standardeinrichtung für JavaScript/TypeScript und Actions.

## Ergebnis

Umgesetzt am 07.12.2026 auf `sprint/01-fundament`, PR #1. Lokal und in der CI
grün: Lint, Typprüfung, Lint-Probe, 40 Unit-, Korpus- und Komponententests,
E2E in drei Browsern gegen den schreibgeschützten Container.

### Ergebnisse der Prüfungen

| Prüfung | Ergebnis |
| --- | --- |
| `rollup-plugin-license` mit Vite 8 | läuft, erfasst aber nur ein Bundle. Ein Sammler führt Haupt- und Worker-Bundle zu einer `THIRD-PARTY-NOTICES.txt` zusammen; eine Lizenz außerhalb der erlaubten Liste bricht den Build ab |
| `paths-ignore` und Push Protection | ohne Befund: Secret Scanning meldet 0 Alerts, und generische Private Keys gehören zu den „non-provider patterns“, die nicht aktiv sind. Neu prüfen, falls diese Muster eingeschaltet werden |
| `ghcr.io`-Paket öffentlich | ja, ohne Klick: Das von `publish` veröffentlichte Paket übernimmt die Sichtbarkeit des öffentlichen Repositorys |
| R1 | siehe unten |
| `@axe-core/playwright` 4.14 mit Playwright 1.65 | verträglich |

### R1: WebCrypto in den Browsern

Chromium 159, Firefox 159 und WebKit 27.2 prüfen alle Signaturen des MVP (RSA
PKCS#1 v1.5 mit SHA-256 und SHA-1, RSA-PSS, ECDSA P-256/384/521, Ed25519) und
importieren RSA-, EC- und Ed25519-Keys (Ed25519 als PKCS#8 v1) für die
Signatur. **Ausnahme:** WebKit auf macOS lehnt EC-Keys in PKCS#8 ohne
eingebetteten Public Key ab (`DataError`); unter Linux klappt es. Folge: Der
Key-Parser in Sprint 3 leitet den Public Key mit `@noble/curves` ab (E9
angepasst, R1 entschieden). Der E2E-Test hält die Ausnahme als erwarteten
Fehlschlag fest.

### Abweichungen vom Plan

- **React Aria fügt `<style>`-Elemente ein.** In Q8/S-01-9 stand, React Aria
  injiziere keine Styles. Das stimmte nicht: `usePress` und (auf mobilem WebKit)
  `usePreventScroll` fügen je einen `<style>` ein. Die CSP erlaubt genau diese
  zwei Texte per Hash, nie `'unsafe-inline'`; Unit- und E2E-Tests sichern das ab,
  auch mit iOS-Emulation.
- **Worker-Timeout** wird nicht im E2E-Test geprüft, sondern im
  Komponententest mit echtem Worker in Chromium. Die Produktion enthält keinen
  Testschalter; der Befehl `debugHang` wirkt nur im Test-Build.
- **Typprüfung** läuft je Konfiguration mit `tsc -p` statt `tsc -b` (S-01-23),
  weil Kern, Oberfläche, Worker, Build-Konfiguration und E2E verschiedene
  `lib`-Einstellungen brauchen.
- **pnpm lokal:** Der `pnpm`-Befehl aus Homebrew ist ein Corepack-Aufruf, der
  pnpm 12 nicht starten kann. Lokal und in der README daher
  `npm install --global pnpm@12.26.0` innerhalb von Node 26.
- **Lokaler Port:** 8080 war auf dem Entwicklungsrechner belegt; lokale Tests
  liefen auf 18080. Im Container bleibt es 8080.

### Messwerte

- Beim Start geladen: 326,6 KiB, davon 316,9 KiB JavaScript (gzip zusammen
  102,4 KiB).
- Abdeckung `packages/core`: 87,9 % der Zeilen (nur berichtet).

### Nach dem Merge erledigt

1. `publish` hat `ghcr.io/c0ball/pki-inspector` mit `:main` und `:sha-794fc4c`
   veröffentlicht (amd64, arm64, SBOM- und Provenance-Attestierung).
2. CodeQL-Standardeinrichtung eingeschaltet.
3. Dependabot schlug als Erstes nginx 1.31.7 (Mainline) vor. Die Konfiguration
   bleibt jetzt bei Patch-Updates der stabilen Linie 1.30.x und schlägt für das
   Node-Image keine neue Hauptversion vor; beides wird bewusst von Hand gehoben.
4. Ebenso schlug Dependabot TypeScript 7 vor. Bis typescript-eslint es
   unterstützt, ignoriert Dependabot Hauptversionen von TypeScript (S-01-5).
