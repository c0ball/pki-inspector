# Sprint 08: Bereitstellung über GitHub Pages

Stand: 08.12.2026 · abgeschlossen, veröffentlicht als `0.2.1`

## Ziel

Nach diesem Sprint lässt sich der PKI Inspector ohne eigenen Server nutzen:
Jedes Release erscheint außer als Image in `ghcr.io` auch unter
`https://c0ball.github.io/pki-inspector/`, mit genau den Dateien, die die
E2E-Tests im Container geprüft haben. Ergebnis ist Version `0.2.1`.

## Scope

| Im Sprint | Nicht im Sprint |
| --- | --- |
| Veröffentlichung auf GitHub Pages bei jedem Release-Tag, aus dem geprüften Image (S-08-3) | Veröffentlichung von `main` oder von Pull Requests |
| manuelle Neuveröffentlichung einer Version, auch zum Zurückholen (S-08-3) | eigene Domain oder Subdomain (später ohne Codeänderung möglich, S-08-2) |
| Prüfung nach dem Deploy: ausgelieferte `index.html` gleich der hochgeladenen (S-08-3) | Sicherheits-Header auf Pages (geht nicht; Lücke dokumentiert, S-08-4) |
| Schutz vor Einbetten per Skript mit Hinweis (S-08-4, S-08-6) | Impressum und Datenschutzerklärung (S-08-5) |
| zwei Sätze im About-Dialog: ohne Gewähr, Server sieht die IP-Adresse (S-08-1, S-08-5) | PWA und Offline-Betrieb (W3, v1) |
| U11 entschieden; README mit „Use it online“; Version `0.2.1` | Tag `v0.1.0` (bleibt bei S6) |

**Befunde:** keine neuen Codes.

**Gestaltungsreferenz:** kein eigenes Mockup. Der Hinweis „eingebettet“
entsteht aus den vorhandenen Bausteinen und steht als Abweichung in der
Gestaltungsreferenz (S-08-6). Der About-Dialog bleibt, wie er ist, mit zwei
Sätzen mehr.

## Vorab geprüft

- **Architektur:** Die Auslieferung sieht ausdrücklich vor, dass dieselben
  Dateien auf jedem Webserver laufen; die CSP kommt dann als Meta-Tag mit
  ([Auslieferung §5](../architektur/auslieferung.md#5-csp-auch-ohne-nginx),
  W4). GitHub Pages ist ein solcher Webserver. E17 (GitHub, Actions, `ghcr.io`)
  gilt weiter.
- **Header auf Pages:** Eine Pages-Seite antwortet nur mit
  `cache-control: max-age=600` und `access-control-allow-origin: *`. Es fehlen
  CSP-Header (also `frame-ancestors`), `X-Frame-Options`,
  `X-Content-Type-Options`, `Permissions-Policy`, COOP und CORP. Im Meta-Tag
  stehen die CSP ohne `frame-ancestors` und die Referrer-Regel
  (`<meta name="referrer" content="no-referrer">`).
- **App:** relative Pfade (`base: "./"`), kein Routing auf dem Server, der
  Worker startet beim Laden der Seite. `localStorage` hält nur Sprache und
  Theme (W6). Weder Tests noch Galerie betten die App in einen Frame ein.
- **Repository:** öffentlich, also Pages ohne Kosten. Pages ist noch nicht
  eingerichtet, eine Umgebung `github-pages` gibt es noch nicht.
- **Nutzerseite des Accounts:** Sie hatte eine abgelaufene eigene Domain
  eingetragen. GitHub leitet deshalb alle Pages des Accounts dorthin um, auch
  eine künftige Seite dieses Projekts. Der Eintrag muss vor dem ersten Deploy
  weg (S-08-7).
- **CI:** `publish` läuft für Tags nach `lint`, `unit`, `image`, `e2e` und
  `visual`. Der Job `image` legt `image.tar` (amd64) als Artefakt ab; dagegen
  laufen die E2E-Tests. Actions sind per SHA gepinnt.
- **Offen aus früheren Sprints:** S6 wartet auf den lokalen Test mit echten
  Vault-Ausgaben und den Tag `v0.1.0`; das bleibt davon unberührt.
- **Abhängigkeiten:** keine neuen npm-Pakete. Neu in der CI:
  `actions/upload-pages-artifact` und `actions/deploy-pages`, per SHA gepinnt.

## Entscheidungen

| # | Entscheidung | Begründung |
| --- | --- | --- |
| S-08-1 | **U11 entschieden:** Der PKI Inspector ist öffentlich nutzbar, ohne Zusagen zu Verfügbarkeit oder Richtigkeit. README und About-Dialog sagen das („Provided as is, without warranty. Check important results yourself.“). Für internes Hosting bleibt das Docker-Image der Weg. U2 (Vertrauensanker) bleibt bis v1 offen | Pages ist bei einem öffentlichen Repository immer öffentlich; nichts verlässt den Browser, also ist das Risiko für Nutzer klein |
| S-08-2 | Adresse `https://c0ball.github.io/pki-inspector/`. Der gemeinsame Origin mit der Nutzerseite und anderen Pages des Accounts ist bewusst in Kauf genommen und dokumentiert. Eine eigene Subdomain (CNAME) geht später ohne Codeänderung | kein eigener Server und keine Domain nötig; der Origin zählt nur, wenn auf einer der anderen Seiten fremde Skripte laufen |
| S-08-3 | Ein eigener Workflow `.github/workflows/pages.yml`, aufgerufen (a) aus `ci.yml` als Job `pages` nur für Tags `v*.*.*` und erst nach `publish`, mit den Dateien aus `/usr/share/nginx/html` des geprüften `image.tar`; (b) manuell (`workflow_dispatch`) mit einer Version, deren Dateien aus `ghcr.io/c0ball/pki-inspector:<version>` kommen. Die Eingabe muss `^[0-9]+\.[0-9]+\.[0-9]+$` erfüllen und kommt nur über eine Umgebungsvariable in die Befehle. Die Umgebung `github-pages` erlaubt nur Tags `v*.*.*` und `main`; nur dieser Job bekommt `pages: write` und `id-token: write`. Nach dem Deploy lädt der Job `index.html` von der Pages-Adresse und vergleicht sie Byte für Byte mit der hochgeladenen; er wiederholt bis zu 3 Minuten, danach wird der Lauf rot | ein Release ist immer Image und Pages zugleich; Pages und Container liefern dieselben Bytes aus; Unfertiges erscheint nie öffentlich; eine Version lässt sich gezielt zurückholen |
| S-08-4 | Schutz vor Einbetten per Skript: `main.tsx` prüft vor dem Start, ob die Seite in einem Frame läuft (`window.top !== window.self`). Dann startet die App nicht (kein Worker, keine Eingabe) und zeigt nur einen Hinweis mit Link zum direkten Öffnen. Das gilt auf jedem Host; im Container blockt vorher der Header. COOP, CORP, `nosniff` und `Permissions-Policy` lassen sich ohne Header nicht nachbauen; die Lücke steht in der Auslieferung | `frame-ancestors` wirkt im Meta-Tag nicht; ohne Start der App gibt es in einem fremden Frame nichts zu bedienen |
| S-08-5 | Der About-Dialog bekommt einen Satz, der für jeden Host stimmt: „The server that delivers this page sees your IP address, like any web server, but never your inputs.“ / „Der Server, der diese Seite ausliefert, sieht wie jeder Webserver deine IP-Adresse, aber nie deine Eingaben.“ Das README nennt GitHub als Host und verlinkt GitHubs Datenschutzerklärung. Impressum und Datenschutzerklärung baut der Sprint nicht ein; ob die öffentliche Seite sie braucht, klärt der Projektinhaber | ehrlich über das, was der Host sieht; die rechtliche Frage kann der Sprint nicht beantworten |
| S-08-6 | Hinweis „eingebettet“ aus den vorhandenen Bausteinen, ohne eigenes Mockup (Abweichung in der Gestaltungsreferenz). Text nach der Spracheinstellung: „PKI Inspector can't run inside another page.“ und der Link „Open PKI Inspector directly“; der Link öffnet die Adresse der Seite in einem neuen Tab (`target="_blank" rel="noopener noreferrer"`), weil `_top` aus einem Frame oft blockiert ist. Komponententest und Screenshot hell und dunkel | ruhig und eindeutig, wie der Hinweis bei fehlendem Secure Context |
| S-08-7 | Vor dem ersten Deploy entfernt Claude die Datei `CNAME` mit der abgelaufenen Domain aus dem Repository der Nutzerseite, per GitHub-API mit der Commit-Nachricht `chore: remove the expired custom domain`, und prüft, dass `c0ball.github.io` danach ohne Umleitung antwortet. Das geschieht getrennt vom Sprint und erst nach ausdrücklicher Freigabe | sonst landet die Pages-Adresse auf einer Domain, die jeder registrieren kann |
| S-08-8 | README: vor „Run it“ ein Abschnitt „Use it online“ mit Adresse und Host; der heutige Abschnitt heißt „Run it yourself“. Nach dem ersten Deploy zeigt das Feld „Website“ des Repositorys auf die Pages-Adresse. Keine `robots.txt`; Suchmaschinen dürfen die Seite finden | wer das Repository öffnet, findet die laufende App sofort |
| S-08-9 | Sprint S8 auf `sprint/08-github-pages`, Version `0.2.1` in allen `package.json` (Patch: keine neue Funktion, nur Schutz und Text). Den Tag `v0.2.1` setzt Claude nach der Endabnahme und einer ausdrücklichen Freigabe; er ist die erste Veröffentlichung auf Pages. Neue Architekturentscheidung E20; U11 entschieden | Tags veröffentlichen Image und Seite; der Ablauf bleibt wie bei `0.2.0` |
| S-08-10 | Tests: Unit-Test der Frame-Prüfung; Komponententest des Hinweises (beide Sprachen, Link-Attribute); Screenshot-Baselines des Hinweises; vorhandene E2E-Tests weiter grün (CSP ohne Verstoß, About-Dialog); Prüfung nach dem Deploy im Workflow. Vor dem Tag lokal: `dist/site` ohne Header ausliefern und in drei Browsern prüfen | die Pages-Auslieferung selbst lässt sich nur nach dem Tag prüfen; vorher sichert die lokale Probe ohne Header ab |
| S-08-11 | **Nachtrag (08.12.2026, in der Umsetzung entschieden):** Der Analyse-Worker startet aus einem `blob:`-Modul, das nur das gebaute Worker-Modul importiert (`?worker&url`). Ein `blob:`-Worker erbt die CSP der Seite, auf Pages also die Meta-CSP; ein Worker aus eigener URL bekäme nur die Header seiner Antwort, auf Pages also gar keine CSP. Die CSP bekommt dafür `worker-src 'self' blob:` (`'self'` für die importierten Module, weil ein Modul-Worker seinen ganzen Modulgraphen unter `worker-src` lädt). Ein E2E-Test lässt Seite und Worker mit und ohne Header eine Anfrage versuchen | ohne das hätte `connect-src 'none'` auf Pages im Worker nicht gegolten: nachgestellt in Chromium, Firefox und WebKit; im Worker laufen Kern und Abhängigkeiten |

## Aufgaben

1. **Planungsdokument** als erster Commit; Abschnitt S8 im Sprint-Schnitt;
   Statustabelle (S8 in Planung).
2. **Domain der Nutzerseite** entfernen (S-08-7), nach ausdrücklicher
   Freigabe, getrennt vom Sprint und vor dem ersten Deploy.
3. **App:** Frame-Prüfung in `main.tsx` und Hinweis (S-08-4, S-08-6); zwei
   Sätze im About-Dialog (S-08-1, S-08-5); Texte DE/EN; Worker-Start über ein
   `blob:`-Modul und `worker-src 'self' blob:` (S-08-11).
4. **CI:** `pages.yml` mit Aufruf aus `ci.yml` und manuellem Lauf; Prüfung
   nach dem Deploy (S-08-3).
5. **Repository-Einstellungen** per `gh api`: Pages-Quelle „GitHub Actions“,
   Umgebung `github-pages` mit Regeln für Tags `v*.*.*` und `main`.
6. **Tests** und Baselines (S-08-10); lokale Probe ohne Header.
7. **Version** `0.2.1`; README (S-08-8, S-08-5).
8. **Doku** nach der Tabelle „Doku-Update-Pflicht“.
9. **Abnahme** durch den Projektinhaber; Tag `v0.2.1` nach Freigabe; Prüfung
   auf der Pages-Adresse; Feld „Website“; „Ergebnis“.

## Im Sprint zu prüfen

| Prüfung | Ausweg, falls nein |
| --- | --- |
| Läuft die App nur mit der Meta-CSP, ohne Header, in Chromium, Firefox und WebKit (lokal ohne Header ausgeliefert)? | Ursache beheben, bevor getaggt wird; kein Ausweg |
| Nimmt `deploy-pages` aus einem Workflow-Aufruf (`workflow_call`) heraus Deployments von Tags an? | Regel der Umgebung anpassen; sonst den Job direkt in `ci.yml` |
| Liefert Pages Worker, Schriften, `favicon.svg` und `THIRD-PARTY-NOTICES.txt` mit passenden MIME-Typen? | Dateiendungen anpassen; das Image bleibt unverändert |
| Ist die neue `index.html` nach höchstens 3 Minuten über das CDN zu sehen? | Wartezeit erhöhen |
| Kann der manuelle Lauf das Image aus `ghcr.io` mit dem `GITHUB_TOKEN` lesen (`packages: read`)? | Paket öffentlich schalten oder Artefakt des Release-Laufs nutzen |

## Doku-Update-Pflicht

| Datei | Änderung | Wann |
| --- | --- | --- |
| `docs/sprints/README.md` | S8 in Planung, später Stand | jetzt und nach der Umsetzung |
| `docs/sprints/sprint-schnitt.md` | Abschnitt S8, Übersichtsdiagramm | mit diesem Planungsdokument |
| `docs/architektur/README.md` | E20 (zweiter Auslieferungsweg), Zeile „Auslieferung“ in der Technologie | Umsetzung |
| `docs/architektur/auslieferung.md` | Abschnitt GitHub Pages: Ablauf, fehlende Header, Frame-Schutz per Skript, gemeinsamer Origin, Zurückholen einer Version | Umsetzung |
| `docs/architektur/offene-punkte.md` | U11 entschieden | Umsetzung |
| `docs/PKI-Inspector-Anforderungen.md` | Betrieb: zusätzlich öffentlich über GitHub Pages | Umsetzung |
| `docs/design/README.md` | Hinweis „eingebettet“ ohne Mockup | Umsetzung |
| `README.md` | „Use it online“, „Run it yourself“, Host und Datenschutz, Version | Umsetzung |
| `SECURITY.md` | prüfen, ob die Pages-Seite genannt werden muss | Umsetzung |
| dieses Dokument | Abschnitt „Ergebnis“ | nach der Umsetzung |

## Abnahme

- [x] Tag `v0.2.1` auf `24a0d39` nach ausdrücklicher Freigabe am 08.12.2026; CI-Lauf 48101969367 mit allen Jobs grün, einschließlich `pages / deploy` und der Prüfung nach dem Deploy (Treffer beim ersten Versuch, Job in 28 s).
- [x] Image `0.2.1` in `ghcr.io`: Tags `0.2.1`, `0.2`, `latest`, `sha-24a0d39`, Digest `sha256:1debd87ab4bcaeca2df049484f6c2adf0acd5039e417cf876e089d6ba3669622`; amd64 und arm64 mit Version `0.2.1` und Commit `24a0d39bf251` in den Labels.
- [x] Auf `https://c0ball.github.io/pki-inspector/` in Chromium, Firefox und WebKit (Playwright): Korpusbeispiel `algorithms/ec-p256` analysiert, beide Signaturen gültig, kein CSP-Verstoß, keine Konsolenfehler; der Worker läuft als `blob:`, Seite und Worker können keine Anfrage senden; der About-Dialog zeigt `0.2.1` und `24a0d39bf251`.
- [x] Eine Testseite auf einem anderen Origin lädt die Pages-Adresse in einem Frame und zeigt in allen drei Browsern den Hinweis statt der App.
- [x] Doku nachgezogen (E20, Auslieferung, U11, Anforderungen, Gestaltungsreferenz, README, `SECURITY.md`, Statustabelle).

## Ergebnis

Umgesetzt am 08.12.2026 auf `sprint/08-github-pages`, PR #20. Endabnahme am
08.12.2026 bestanden; PR #20 ist gemergt (`24a0d39`), der Tag `v0.2.1` ist der
erste Deploy auf Pages. Lokal grün:
Lint, Typen, Lint-Probe, 277 Kern- und Korpustests (Abdeckung `packages/core`
94,3 % der Zeilen), 269 Web- und Komponententests, 98 Tests in
`tools/corpus-gen`, E2E in drei Browsern (184 bestanden, 5 übersprungen), 86
Screenshot-Tests. Größen unkomprimiert (gzip): Haupt-Bundle 731,4 KiB
(215,0 KiB), Worker 137,4 KiB (46,7 KiB).

Vor der Umsetzung, getrennt vom Sprint und nach ausdrücklicher Freigabe
(S-08-7): Die Datei `CNAME` mit der abgelaufenen Domain ist aus dem Repository
der Nutzerseite entfernt. Die Nutzerseite und andere Pages des Accounts
antworten wieder unter `c0ball.github.io`, ohne Umleitung.

Repository-Einstellungen (Aufgabe 5): Pages mit der Quelle „GitHub Actions“
unter `https://c0ball.github.io/pki-inspector/`, HTTPS erzwungen. Die Umgebung
`github-pages` erlaubt Deployments nur von `main` und von Tags `v*.*.*`.

### Ergebnisse der Prüfungen

| Prüfung | Ergebnis |
| --- | --- |
| App nur mit der Meta-CSP, ohne Header | ja, in Chromium, Firefox und WebKit; statt einer Probe von Hand prüft das jetzt der E2E-Test `static-hosting.spec.ts`, der alle Sicherheits-Header entfernt. Dabei fiel auf, dass der Worker ohne Header keine CSP hat; daraus wurde S-08-11 |
| `deploy-pages` aus `workflow_call` mit Tags | ja; die Regel `v*.*.*` der Umgebung `github-pages` lässt den Tag zu |
| MIME-Typen auf Pages | ja: `application/javascript` für App und Worker, `text/css`, `font/woff2`, `image/svg+xml`, `text/plain` für `THIRD-PARTY-NOTICES.txt`; `50x.html` gibt 404 |
| neue `index.html` nach höchstens 3 Minuten | ja, beim ersten Versuch; die Prüfung fragt mit einer neuen Query an jedem Cache vorbei |
| manueller Lauf liest das Image mit `GITHUB_TOKEN` | ja; Lauf 48103538649 mit `0.2.1` hat das Image gezogen und dieselben Dateien neu veröffentlicht |

Pages schickt unter `github.io` außer `cache-control` und
`access-control-allow-origin` auch `strict-transport-security`
(`max-age=31556952`); die Auslieferung nennt das jetzt.

### Abweichungen vom Plan

- **S-08-11 neu:** Der Worker startet aus einem `blob:`-Modul und erbt so die
  CSP der Seite; `worker-src 'self' blob:`. Ein Versuch, `worker-src` auf
  `blob:` allein zu verschärfen, scheiterte: Ein Modul-Worker lädt auch seine
  importierten Module unter `worker-src`. Die `blob:`-URL wird erst
  freigegeben, wenn der Worker antwortet oder scheitert, weil Chromium sie erst
  nach dem Konstruktor lädt.
- **Tests:** Die geplante Probe von Hand ohne Header ersetzt ein E2E-Test in
  drei Browsern. Er nimmt die Header über `page.route` weg und lädt die App im
  Frame einer Seite auf einem anderen Port von `127.0.0.1`. Der Header-Test
  prüft das Worker-Skript nicht mehr auf Header, sondern dass Seite und Worker
  keine Anfrage senden können.
- **Oberfläche:** `features/secure-context` heißt jetzt `features/startup`;
  der Hinweis ohne Secure Context und der neue Hinweis „eingebettet“ teilen
  sich `StartBlockedPage`.
- **Workflow:** `50x.html` aus dem nginx-Basis-Image kommt nicht auf Pages.

Das Feld „Website“ des Repositorys zeigt auf die Pages-Adresse (S-08-8).

### Offen

- Aus S6: lokaler Test mit echten Vault-Ausgaben und Tag `v0.1.0`.
- Ob die öffentliche Seite ein Impressum oder eine Datenschutzerklärung
  braucht, klärt der Projektinhaber (S-08-5).
