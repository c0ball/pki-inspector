# Sprint 09: Algorithmen bewerten

Stand: 13.12.2026 · abgeschlossen, veröffentlicht als `0.3.0`

## Ziel

Nach diesem Sprint bewertet der PKI Inspector die Algorithmen von Keys und
Signaturen. Er warnt immer bei CA-Zertifikaten mit P-256-Key, denen Chrome und
Microsoft 2027 das Vertrauen entziehen, und meldet RSA unter 2048 Bit sowie
SHA-1- und MD5-Signaturen als Fehler. Ein Schalter „Vorsorgliche Prüfung“
meldet zusätzlich Kurven unter Verdacht und die Quantenfristen der NIST.
Ergebnis ist Version `0.3.0`.

## Scope

| Im Sprint | Nicht im Sprint |
| --- | --- |
| `ALG.CA_KEY_P256_DISTRUST`, immer an (S-09-2) | Trust Store, also ob eine Root öffentlich vertraut ist (U2) |
| `ALG.RSA_KEY_TOO_SMALL`, `ALG.SIGNATURE_SHA1`, immer an (S-09-4) | weitere Best Practices (Laufzeiten, Seriennummer-Entropie, SKI/AKI) |
| Schalter „Vorsorgliche Prüfung“ mit `ALG.KEY_UNDER_SUSPICION` und `ALG.QUANTUM_DEADLINE` (S-09-3, S-09-7, S-09-11) | ML-DSA lesen und prüfen (S10, W7) |
| Quellen mit URL und mehrere Quellen je Befund (S-09-5) | hybride und Composite-Zertifikate |
| Stand der Hinweise als Konstante (S-09-6) | Nachladen aktueller Hinweise aus dem Netz |
| Marken in Details und Chain, Hinweis in „Extract CSR“ (S-09-8, S-09-10) | zlint |
| Version `0.3.0`; Tag nach Freigabe | |

**Befunde:** fünf neue Codes in der neuen Kategorie `algorithm`; der Katalog
wächst von 34 auf 39 Codes.

| Code | Schweregrad | Wann |
| --- | --- | --- |
| `ALG.CA_KEY_P256_DISTRUST` | Warnung | immer |
| `ALG.RSA_KEY_TOO_SMALL` | Fehler | immer |
| `ALG.SIGNATURE_SHA1` | Fehler | immer |
| `ALG.KEY_UNDER_SUSPICION` | Warnung | Schalter an |
| `ALG.QUANTUM_DEADLINE` | Hinweis | Schalter an |

**Gestaltungsreferenz:** kein eigenes Mockup. Neu sind der Baustein `Switch`
(React Aria) mit Galerie-Seite, ein Popover mit der Erklärung zum Schalter,
eine Statusmarke an „Public key“ in den Details und ein Symbol am Knoten der
Chain. Alles folgt E18 (Status immer mit Symbol und Text); die Abweichung vom
Mockup-Prinzip steht in der Gestaltungsreferenz.

## Vorab geprüft

- **Lage:** Die Recherche
  [Kryptolage Dezember 2026](../recherche/kryptolage-2026-12.md) (PR #23)
  trennt Belegtes von Vermutetem. Belegt sind die Termine von Chrome
  (15.03.2027, CA-Keys mit P-256 in Chains zu Roots im Chrome Root Store) und
  Microsoft (P-256-Roots: Windows 23.02.2027, Edge 15.03.2027). Nicht belegt
  ist, welche Kurve wie stark geschwächt ist. Die finale NIST IR 8547 setzt für
  RSA, ECDSA und EdDSA „deprecated“ nach 2030 und „disallowed“ nach 2035.
- **Architektur:** Befunde sind Daten mit festem Schweregrad je Code und
  höchstens einer Quelle (`rfc`, `cabf`, `implementation`). Links gibt es nur
  für RFCs und X.690 (`sourceParts`). Texte liegen in `texts.*.ts`. Die
  Oberfläche übersetzt Parameter selbst (`localParams`), etwa `reason`. Jeder
  Code braucht einen Korpusfall (Katalog-Abdeckung).
- **Daten im Kern:**
  - Je Zertifikat, CSR und Key sind Algorithmus (`rsa`, `ec`, `ed25519`,
    `ed448`, `ml-dsa` …), RSA-Länge und Kurve bekannt.
  - Zertifikate tragen `isCA` und `selfIssued`, CSRs bisher kein `isCA`. Das
    beantragte Basic Constraints muss in die Zusammenfassung des CSR.
  - Der Prüfzeitpunkt kommt schon heute aus dem Worker in die Regeln.
- **Korpus:**
  - 94 Fälle; 21 davon enthalten ein CA-Zertifikat mit P-256-Key, 52 überhaupt
    einen P-256-Key, 3 einen Ed25519-Key.
  - RSA unter 2048 Bit gibt es in `algorithms/rsa-sizes`, eine SHA-1-Signatur
    in keinem Fall.
  - Geprüft wird in 28 Fällen am 01.01.2027 und in 64 am 01.06.2027, also vor
    bzw. nach dem Chrome-Termin.
- **Gespeichert** werden bisher nur Sprache und Theme (W6, S-01-11).
- **Abhängigkeiten:** keine neuen; `Switch`, `DialogTrigger` und `Popover`
  stammen aus `react-aria-components`, das schon im Projekt ist.

## Entscheidungen

| # | Entscheidung | Begründung |
| --- | --- | --- |
| S-09-1 | Sprint S9 „Algorithmen bewerten“ auf `sprint/09-algorithmen`, Version `0.3.0`. Nicht im Sprint: Trust Store (U2), zlint, hybride und Composite-Zertifikate, ML-DSA. ML-DSA wird der Sprint S10 direkt danach; W7 („ML-DSA erst in v2“) wird dafür neu entschieden | neue Funktion, also Minor; Vault Enterprise stellt ML-DSA-Zertifikate schon aus |
| S-09-2 | `ALG.CA_KEY_P256_DISTRUST` (Warnung) an Zertifikaten mit `isCA` und EC-Key auf P-256 sowie an CSRs, die `CA:TRUE` beantragen. Der Text nennt Chrome (ab 15.03.2027, CA-Keys in Chains zu öffentlich vertrauten Roots) und Microsoft (P-256-Roots: Windows ab 23.02.2027, Edge ab 15.03.2027) und formuliert die Termine zeitneutral. Parameter: `role` (`root`, `intermediate`, `csr`) und je Termin der Zustand am Prüfzeitpunkt (`upcoming`, `in-effect`), den die Oberfläche als „ab“ oder „seit“ übersetzt. Der Text sagt, dass Chrome private PKIs nicht blockt und das Tool nicht weiß, ob die Root öffentlich vertraut ist (U2). Quellen: Chrome-Blog und Microsoft Trusted Root Program | belegte Termine mit Folgen für jede öffentliche Chain; Warnung statt Fehler, weil private PKIs nicht betroffen sind |
| S-09-3 | Schalter „Vorsorgliche Prüfung“, standardmäßig aus. Er schaltet `ALG.KEY_UNDER_SUSPICION` (Warnung) und `ALG.QUANTUM_DEADLINE` (Hinweis) zu. Der erste gilt für jeden Key auf einer Kurve, die das NSA-Advisory zur Inventur nennt: alle Kurven außer P-384 und P-521, dazu EdDSA (Ed25519, Ed448). Der Text sagt „möglicherweise geschwächt“, ausdrücklich ohne öffentlichen Angriff, mit Quellen und Stand. Der zweite gilt für Zertifikate mit RSA-, EC- oder EdDSA-Key, deren `notAfter` nach dem 31.12.2030 liegt; der Parameter `deadline` nennt 2030 („deprecated“) oder, nach dem 31.12.2035, 2035 („disallowed“). ML-DSA-Keys bekommen keinen der beiden | der Verdacht ist nicht belegt und die Quantenfrist trifft fast jedes heutige Zertifikat; immer an wäre Lärm |
| S-09-4 | Immer an: `ALG.RSA_KEY_TOO_SMALL` (Fehler) für RSA unter 2048 Bit an Zertifikaten, CSRs und Keys; `ALG.SIGNATURE_SHA1` (Fehler) für Zertifikate und CSRs mit SHA-1- oder MD5-Signatur, außer selbstsignierten Roots. Quellen: CA/Browser Forum Baseline Requirements | „Best Practices“ aus den Anforderungen; solche Keys und Signaturen lehnen Browser und OpenSSL in der Standardeinstellung ab |
| S-09-5 | `FindingSource` bekommt eine optionale feste `url` und die Art `guidance` (NSA, NIST) neben `rfc`, `cabf` und `implementation` (Chrome, Microsoft). Ein Befund kann mehrere Quellen haben. URLs kommen nur aus dem Katalog im Code, nie aus Eingaben. Links wie bei den RFCs: neuer Tab, `noopener noreferrer`, Symbol „extern“; die App selbst stellt keine Anfrage | die neuen Befunde beruhen auf Ankündigungen und Richtlinien, nicht auf RFCs |
| S-09-6 | Eine Konstante „Stand der Algorithmus-Hinweise“ im Kern, zunächst 13.12.2026. Die Texte der datierten Befunde, die Erklärung zum Schalter und der About-Dialog nennen sie. Ändert sich die Lage, folgt ein Patch-Release mit neuem Katalog und neuem Stand; der Befundkatalog beschreibt den Ablauf | das Tool ist offline und kann nichts nachladen; Nutzer sollen sehen, wie alt die Bewertung ist |
| S-09-7 | Der Schalter steht im Kopf des Bereichs „Findings“ neben „checked at …“. Er wird in `localStorage` neben Sprache und Theme gespeichert, nie PKI-Daten (Nachtrag zu W6); README und About passen den Satz zur Speicherung an. Der Worker bekommt einen Befehl wie `setValidationTime`, der Snapshot trägt den Zustand, Korpusfälle können ihn in `case.json` setzen (`precautionary: true`) | dort, wo die Befunde stehen; eine bewusste Wahl soll das Neuladen überleben |
| S-09-8 | Statusmarke mit Symbol und Kurztext an der Zeile „Public key“ in den Details, etwa „Chrome distrust 15 Mar 2027“; ein Klick führt zum Befund. Am Knoten der Chain neben dem Algorithmus dasselbe Symbol, nur bei Fehlern und Warnungen, nicht bei Hinweisen | Befunde fallen dort auf, wo man den Key sieht; die Chain bleibt ruhig |
| S-09-9 | `ALG.KEY_UNDER_SUSPICION` entsteht einmal je Public Key (SPKI) und verweist auf alle Objekte mit diesem Key. `ALG.CA_KEY_P256_DISTRUST` und `ALG.QUANTUM_DEADLINE` bleiben je Zertifikat bzw. CA-CSR. Bei eingeschaltetem Schalter bekommt ein P-256-CA-Zertifikat beide Warnungen | ein Befund je Ursache; verschiedene Gründe und Quellen bleiben getrennt |
| S-09-10 | „Extract CSR“ nennt Algorithmus-Befunde des Zertifikats unter den Hinweisen: immer bei P-256 an einer CA und bei RSA unter 2048 Bit, bei eingeschaltetem Schalter auch beim Verdacht gegen die Kurve. Dazu der Satz, dass ein CSR mit demselben Key das Problem fortschreibt. Ohne geladenen Key steht ein Befehl für einen neuen Key dabei: `openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-384 -out <name>.key`, mit dem Dateinamen nach S-07-3 | wer einen CSR aus einem betroffenen Zertifikat zieht, soll das vorher wissen |
| S-09-11 | Baustein `Switch` (React Aria) nach den Tokens, mit Galerie-Seite und Screenshots hell und dunkel; Beschriftung „Precautionary checks“ bzw. „Vorsorgliche Prüfung“. Ein Info-Symbol öffnet ein Popover: drei Sätze, was der Schalter prüft, der Stand und Links auf NSA, NIST und Mozilla. Kein eigenes Mockup, keine Zwischenabnahme; die neuen Zustände kommen als Bilder in den PR | kleiner, eindeutiger Baustein; die Erklärung ist nur einen Klick entfernt |
| S-09-12 | Korpus: `case.json` kann `precautionary: true` setzen. Neue Fälle `algorithms/sha1-signature`, `algorithms/precautionary` (P-256, P-384, Ed25519 und RSA mit Laufzeiten über 2030 und 2035, Schalter an) und ein Fall mit P-256-Root und Prüfzeitpunkt vor dem Windows-Termin. `algorithms/rsa-sizes` bekommt `ALG.RSA_KEY_TOO_SMALL`, die 21 Fälle mit P-256-CA und der CA-CSR aus V8 bekommen `ALG.CA_KEY_P256_DISTRUST`; jede neue Erwartung wird einzeln geprüft. Unit-Tests als Tabellen über Key-Arten, Kurven, `isCA` und Grenzdaten (14./15.03.2027, 22./23.02.2027, 31.12.2030, 31.12.2035). E2E in drei Browsern: Schalter blendet Befunde ein und aus und bleibt nach dem Neuladen; neue Quell-Links öffnen einen neuen Tab ohne Anfrage der App; axe ohne Verstöße; keine CSP-Verstöße, auch beim Popover. Screenshots: Befundliste mit Schalter, Popover, Statusmarke in den Details, Hinweis im CSR-Dialog | jeder Code mit Korpusfall; die Grenzen der Termine sind die fehleranfälligste Stelle |
| S-09-13 | Reihenfolge: Planungsdokument; Kern (Quellen mit URL, Basic Constraints im CSR, Regeln, Texte, Stand-Konstante, Worker-Befehl); Korpus; Oberfläche (Schalter, Popover, Marken, CSR-Hinweis); Tests und Baselines; Version `0.3.0`; Doku; Endabnahme; Tag `v0.3.0` nach ausdrücklicher Freigabe, der Image und Pages veröffentlicht | wie in S7 und S8 |

## Aufgaben

1. **Planungsdokument** als erster Commit; Abschnitt S9 im Sprint-Schnitt;
   Statustabelle (S9 in Planung).
2. **Kern:** `FindingSource` mit `url`, Art `guidance` und mehreren Quellen
   (S-09-5), Links in `sourceParts`; Basic Constraints in der Zusammenfassung
   des CSR; fünf Regeln mit Texten DE/EN (S-09-2 bis S-09-4, S-09-9);
   Stand-Konstante (S-09-6); Option „vorsorglich“ in Engine und Worker
   (S-09-7).
3. **Korpus:** neue Fälle und neue Erwartungen (S-09-12); Generator für SHA-1-
   und P-256-Root-Fälle.
4. **Oberfläche:** Baustein `Switch` mit Galerie, Schalter mit Popover im
   Bereich „Findings“, Speicherung (S-09-7, S-09-11); Statusmarke in den
   Details, Symbol in der Chain (S-09-8); Hinweis in „Extract CSR“ (S-09-10);
   Stand im About-Dialog (S-09-6); Texte DE/EN.
5. **Tests** und Baselines (S-09-12).
6. **Version** `0.3.0`; README.
7. **Doku** nach der Tabelle „Doku-Update-Pflicht“.
8. **Abnahme** durch den Projektinhaber; „Ergebnis“; Tag `v0.3.0` nach
   Freigabe.

## Im Sprint zu prüfen

| Prüfung | Ausweg, falls nein |
| --- | --- |
| Lassen sich mit dem Korpus-Werkzeug Zertifikate mit SHA-1-Signatur erzeugen (Node WebCrypto, `@peculiar/x509`)? | OpenSSL mit `-sigopt` und niedrigerem Security Level im Korpus-Werkzeug |
| Kommt das Popover von React Aria ohne neuen Inline-Style aus, in allen drei Browsern? | eigener Hash nach E14, mit E2E-Test; sonst ein Dialog statt Popover |
| Bleibt die Befundliste mit eingeschaltetem Schalter bei `perf/fifty-certificates` unter 1 s? | Regeln je Key cachen |

## Doku-Update-Pflicht

| Datei | Änderung | Wann |
| --- | --- | --- |
| `docs/sprints/README.md` | S9 in Planung, später Stand | jetzt und nach der Umsetzung |
| `docs/sprints/sprint-schnitt.md` | Abschnitt S9 | mit diesem Planungsdokument |
| `docs/architektur/README.md` | E21 (Algorithmen bewerten: immer an gegen vorsorglich, Stand, Quellen mit URL) | Umsetzung |
| `docs/architektur/befundkatalog.md` | Abschnitt „Algorithmen“ mit fünf Codes, Quellen mit URL, Ablauf für Patch-Releases bei neuer Lage | Umsetzung |
| `docs/architektur/datenmodell.md` | `FindingSource` mit `url` und mehreren Quellen; Option „vorsorglich“ im Snapshot; `isCA` im CSR | Umsetzung |
| `docs/architektur/offene-punkte.md` | W6: Nachtrag zur Speicherung des Schalters; W7: ML-DSA als S10 | Umsetzung |
| `docs/architektur/testkorpus.md` | `precautionary` in `case.json`, neue Fälle | Umsetzung |
| `docs/PKI-Inspector-Anforderungen.md` | „Best Practices“ teilweise umgesetzt | Umsetzung |
| `docs/design/README.md` | Stand nach Sprint 9: `Switch`, Popover, Statusmarke, Symbol in der Chain | Umsetzung |
| `README.md` | Algorithmus-Hinweise, Schalter, Speicherung, Version | Umsetzung |
| dieses Dokument | Abschnitt „Ergebnis“ | nach der Umsetzung |

## Abnahme

- [x] Ein CA-Zertifikat mit P-256-Key zeigt `ALG.CA_KEY_P256_DISTRUST` mit den Terminen von Chrome und Microsoft, je nach Prüfzeitpunkt „ab“ oder „seit“; ein Leaf mit P-256-Key nicht.
- [x] RSA unter 2048 Bit und SHA-1-Signaturen melden einen Fehler; eine selbstsignierte Root mit SHA-1 nicht.
- [x] Mit eingeschaltetem Schalter erscheinen `ALG.KEY_UNDER_SUSPICION` (einmal je Key) und `ALG.QUANTUM_DEADLINE`; ausgeschaltet nicht. Die Wahl überlebt das Neuladen.
- [x] Alle neuen Quellen sind verlinkt und öffnen einen neuen Tab; die App stellt keine Anfrage. Ausnahme: das NSA-Advisory steht ohne Link, weil es keine Primär-URL gab.
- [x] Stand der Hinweise im Popover, in den Befundtexten und im About-Dialog.
- [x] Korpus grün, Katalog-Abdeckung für alle 39 Codes; E2E in drei Browsern, axe ohne Verstöße, keine CSP-Verstöße.
- [x] Version `0.3.0`; Endabnahme durch den Projektinhaber am 13.12.2026; Tag `v0.3.0` auf `315d8e8` nach ausdrücklicher Freigabe, CI-Lauf 49131750521 mit allen Jobs grün. Image-Tags `0.3.0`, `0.3`, `latest`, `sha-315d8e8`, Digest `sha256:fc7db3dcf20b61cd923381f1abd00071fadf52112835f7a86ca943761263af66`, amd64 und arm64 mit Version und Commit in den Labels. Auf Pages in Chromium, Firefox und WebKit geprüft: P-256-Befunde, Schalter, About mit `0.3.0`, Commit und Stand, keine CSP-Verstöße, Seite und Worker ohne Anfrage.

## Ergebnis

Umgesetzt am 13.12.2026 auf `sprint/09-algorithmen`, PR #24. Endabnahme am
13.12.2026 bestanden; PR #24 ist gemergt (`315d8e8`), der Tag `v0.3.0`
veröffentlicht Image und Pages. Lokal grün:
Lint, Typen, Lint-Probe, 319 Kern- und Korpustests (Abdeckung
`packages/core` 94,4 % der Zeilen), 278 Web- und Komponententests, 198 Tests
in `tools/corpus-gen`, E2E in drei Browsern, 94 Screenshot-Tests. Der Korpus
hat 97 Fälle, 3 davon neu. 22 bestehende Fälle haben neue Erwartungen (21 mit
P-256-CA, `algorithms/rsa-sizes`); jede ist zweifach gegengeprüft, mit
OpenSSL und mit `node:crypto`. Größen unkomprimiert (gzip): Haupt-Bundle
754,2 KiB (221,8 KiB), Worker 141,4 KiB (47,9 KiB); nach S8 waren es
731,4 KiB und 137,4 KiB.

### Ergebnisse der Prüfungen

| Prüfung | Ergebnis |
| --- | --- |
| SHA-1-Signaturen mit dem Korpus-Werkzeug | ja, mit dem eigenen Baukasten und `node:crypto` (`signer(key, { hash: "sha1" })`); MD5 prüft nur der Tabellentest, weil OpenSSL MD5-Kanten im Korpus-Test ablehnen würde |
| Popover ohne neuen Inline-Style | ja; die E2E-Tests mit CSP-Prüfung und der Test für mobiles WebKit bleiben grün, ein neuer Hash ist nicht nötig |
| `perf/fifty-certificates` mit Schalter | 13 bis 26 ms im Kern, mit und ohne Schalter; der E2E-Leistungstest bleibt grün |

### Abweichungen vom Plan

- **CA-CSR im Korpus:** Der Vault-Fall V8 ist ein RSA-CSR ohne beantragtes
  Basic Constraints und bekommt den Befund zu Recht nicht. Den CSR für eine
  P-256-CA deckt der neue Fall `algorithms/p256-ca-dates`.
- **Erwartungen im Generator:** `writeCase` leitet die zwei immer aktiven
  Befunde an Zertifikaten mit `node:crypto` ab, damit ein späterer Lauf sie
  behält; ein neuer Test prüft das gegen jeden erzeugten Fall.
- **NSA ohne Link:** Für das Advisory fand sich keine Primär-URL; es steht als
  Quelle ohne Link, Mozilla und NIST sind verlinkt.
- **Info-Button:** heißt „Explain precautionary checks“ statt „About …“, damit
  er sich vom Button „About“ der Kopfleiste unterscheidet.
- **Marken:** `ALG.SIGNATURE_SHA1` steht an der Zeile „Signature“, nicht an
  „Public key“. In der Chain gibt es ein Symbol je Schweregrad statt je
  Befund. Die Marken in den Details sind mindestens 24 px hoch (axe
  `target-size`, WCAG 2.2).
- **Tests:** Die Erkennungstests in `detect-engine.test.ts` blenden
  `ALG.*`-Befunde aus, weil ihre Fixtures P-256-CAs enthalten. Der E2E-Test
  „no view shows bytes of a private key“ klappt nur noch Befundzeilen auf, weil
  auch der Info-Button `aria-expanded` trägt.

### Offen

- S10: ML-DSA lesen und prüfen (W7).
- Aus S8: Ob die öffentliche Seite ein Impressum oder eine
  Datenschutzerklärung braucht, klärt der Projektinhaber.
