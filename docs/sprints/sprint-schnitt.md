# Sprint-Schnitt MVP

Stand: 07.12.2026 · Grundlage: abgestimmte [Architektur](../architektur/README.md)

Sieben Sprints bis zum MVP; der Gestaltungssprint S1b kam nach Sprint 1 hinzu (07.12.2026). Jeder Sprint endet mit etwas Sichtbarem und
Getestetem. Hier stehen Ziel, Scope und Abnahme; die Details plant je Sprint
eine eigene Session im Dokument `sprint-NN-<thema>.md`.

```
S1 Fundament ─► S1b Gestaltung ─► S2 Eingabe und Erkennung ─► S3 Parser und Detailansicht ─► S4 Analyse-Engine ─┬─► S5 Chain
                                                                                                                 └─► S6 Abgleich und MVP-Abnahme ─► S7 Quellen-Links und CSR aus Zertifikat (0.2.0) ─► S8 Bereitstellung über GitHub Pages (0.2.1) ─► S9 Algorithmen bewerten (0.3.0) ─► S10 ML-DSA (0.4.0)
```

S5 und S6 hängen beide nur an S4. Geplant ist S5 vor S6, damit S6 die Abgleiche
gleich im Graph zeigen kann.

Für alle Sprints gilt: Code und READMEs sind englisch, Sprintdokumente und die
übrige Doku unter `docs/` deutsch (siehe [Konventionen](../README.md#konventionen)).

## Überblick

| Sprint | Ziel | Befundcodes | Korpus | Zu entscheiden in der Planung |
| --- | --- | --- | --- | --- |
| S1 | abgesichertes Gerüst: Build, Tests, CI, Container, Worker, Sprachen, Theme | – | Gerüst, Test-Runner | W6, R1, Versionen, Store, Image-Push |
| S1b | visuelle Richtung und Gestaltungssystem, bevor die Ansichten entstehen | – | – | Richtung, Schrift, Icons, Form der Mockups, Screenshot-Tests |
| S2 | jede Eingabe wird erkannt, zerlegt und zusammengefasst | 10 (`INPUT.*`, `CHAIN.DUPLICATE`) | `formats/`, `vault/` (V1–V9) | U4, U8, Vault-Gegenprobe |
| S3 | jedes Objekt wird gelesen und verständlich gezeigt (U1) | 4 (`VALIDITY.*`, `INPUT.EXTENSION_UNREADABLE`) | `algorithms/`, `idm/`, `letsencrypt/` | R3, OID-Umfang |
| S4 | Kanten, Signaturen und Pfade mit Befunden | 13 (`SIG.*`, `CHAIN.*`, `VAULT.*`) | `broken/`, `perf/` | R2, R4, Rollen, bevorzugter Pfad, Aufteilung `CHAIN.ISSUER_MISSING` |
| S5 | Chain als Rückgrat der Auswahl (U4) | – | Tiefengrenze, vier Pfade | Darstellung (E19, W10) |
| S6 | CSR- und Key-Abgleich (U3, U7), MVP-Abnahme | 7 (`MATCH.*`) | `broken/` (Abgleich), `corpus/local/` | U5 |

Damit sind alle 34 Codes des [Befundkatalogs](../architektur/befundkatalog.md)
genau einem Sprint zugeordnet.

## S1 · Fundament

**Ziel:** Ein leeres, aber vollständig abgesichertes Gerüst. Danach arbeitet
jeder Sprint nur noch fachlich.

**Voraussetzung:** Das GitHub-Repository ist angelegt, entweder von dir oder von
mir nach deiner Freigabe.

| Im Sprint | Nicht im Sprint |
| --- | --- |
| pnpm-Workspace mit `packages/core` und `apps/web`, TypeScript `strict`, ESLint mit Importgrenzen (E1), Vitest, Playwright für Chromium, Firefox und WebKit | jede fachliche Erkennung und jedes Parsen |
| `LICENSE` (Apache 2.0), `NOTICE`, automatisch erzeugte Liste der Drittlizenzen | |
| App-Rahmen mit den Bereichen Eingabe/Bestand, Graph, Details, Befunde als Platzhalter; i18n DE/EN mit Umschaltung (E15); hell/dunkel mit Design-Tokens; Fokusführung | |
| Worker mit typisiertem Nachrichtenprotokoll und Platzhalter-Kern; Timeout und Neustart | |
| Prüfung auf Secure Context mit verständlicher Erklärung | |
| Kern: Typen des Datenmodells und des Snapshots, Gerüst des Befundkatalogs mit Texten DE/EN, Test zur Katalog-Abdeckung | |
| CSP aus einer Quelle als Meta-Tag und nginx-Snippet; `default.conf`; mehrstufiges Dockerfile mit gepinnten Digests; `.dockerignore` | |
| GitHub Actions: Lint, Typprüfung, Unit-Tests, E2E in drei Browsern, Docker-Build, Header-Test am Container, Größenbericht, Image nach `ghcr.io` | |
| `.gitignore` ergänzt (`corpus/local/`, Build- und Testausgaben), `.github/secret_scanning.yml` | |
| Korpus-Gerüst: `corpus/README.md`, Schema für `case.json`, Korpus-Test-Runner, Generator-Grundgerüst in `tools/corpus-gen`, ein erster einfacher Fall | |
| R1: Browser-Test für WebCrypto mit RSA PKCS#1 v1.5 und PSS, ECDSA P-256/384/521, Ed25519 und dem Import von EC-Keys in PKCS#8 | |

**Abnahme:**

- [ ] `docker run` startet die App; sie läuft auch mit `--read-only`.
- [ ] E2E in allen drei Browsern grün: keine CSP-Verstöße, nach dem Laden keine Netzwerkanfragen.
- [ ] Alle Sicherheits-Header an `index.html`, an einer Datei unter `/assets/` und am Worker-Skript; Meta-CSP und Header-CSP stimmen überein.
- [ ] Sprache und Theme lassen sich umschalten, alles ist per Tastatur erreichbar.
- [ ] CI auf GitHub grün, Image in `ghcr.io`.
- [ ] Ergebnis von R1 im Sprintdokument festgehalten.

## S1b · Gestaltung

**Ziel:** Die Oberfläche bekommt eine eigene, durchdachte Gestalt, bevor S2 bis
S6 die eigentlichen Ansichten bauen: hochwertig, intuitiv für PKI-Fachleute und
erkennbar nicht nach generischem KI-Look. Eingeplant am 07.12.2026, weil das
Gerüst aus S1 bewusst nur neutral war.

**Werkzeuge:** passende Design-Skills, mindestens `frontend-design` (Richtung,
Typografie, eigenständige Entscheidungen statt Vorlagen) und `apple-design`
(Klarheit, Rückmeldung, Bewegung, Materialien, Typografie). Für den Feinschliff
nach Bedarf `emil-design-eng`, für Belastungstests mit extremen Daten
`break-ui`.

| Im Sprint | Nicht im Sprint |
| --- | --- |
| Zielbild: wer die App wie nutzt (dichte Information, schnelles Erfassen von Status, Arbeit unter Zeitdruck), daraus Gestaltungsprinzipien | fachliche Funktionen (ab S2) |
| zwei bis drei visuelle Richtungen, Entscheidung durch den Projektinhaber (in der Planung anhand von Steckbriefen getroffen: Richtung C, S-01b-5) | Layout-Berechnung des Graphen (S5) |
| Design-Tokens hell und dunkel: Farben inklusive Statusfarben, Typo-Skala, Abstände, Radien, Schatten, Bewegung | |
| Basisbausteine: Panel, Statusabzeichen (Symbol und Text), Tabelle, Liste, Buttons, Umschalter, Dialog, Leer- und Fehlerzustände, Darstellung von Fingerprints, Seriennummern und Namen | |
| Anwendung auf das bestehende Gerüst: Kopfzeile, Bereiche, „Über“-Dialog, Secure-Context-Seite | |
| Mockups der Hauptansichten mit realistischen Daten als Referenz für S2 bis S6: Eingabe mit Erkennungs-Zusammenfassung, Bestand, Detailansicht, Chain-Graph mit Platzhalter und mehreren Pfaden, Befundliste, CSR-Abgleich | |
| zurückhaltende Bewegung mit `prefers-reduced-motion` | |

**Abnahme:**

- [ ] Eine visuelle Richtung ist gewählt und mit ihren Prinzipien dokumentiert.

Ergebnis: [Gestaltungsreferenz](../design/README.md); Abnahme im
[Planungsdokument](sprint-01b-gestaltung.md).
- [ ] Tokens und Basisbausteine sind umgesetzt; das Gerüst nutzt sie in hell und dunkel.
- [ ] Mockups der Hauptansichten liegen im Repository und sind als Referenz in den Sprintdokumenten S2 bis S6 verlinkt.
- [ ] axe-core weiter ohne Verstöße gegen WCAG AA; CSP unverändert streng (keine externen Schriften oder Ressourcen).
- [ ] Der Projektinhaber hat Gerüst und Mockups im Browser gesehen und freigegeben.

## S2 · Eingabe und Erkennung

**Ziel:** Jede Eingabe aus dem Must-Umfang wird erkannt, in Fragmente zerlegt und
verständlich zusammengefasst, z. B. „Vault-JSON: 1 Zertifikat, 2 CA-Zertifikate,
1 Private Key“. „CA-Zertifikat“ ergibt sich hier aus der Vault-Rolle;
fachliches Parsen folgt in S3.

**Gestaltungsreferenz:** Mockups [01 Erster Start](../design/mockups/01-first-start-light.png), [02 Eingabe](../design/mockups/02-input-light.png), [03 Bestand](../design/mockups/03-inventory-light.png), [08 Worker-Fehler](../design/mockups/08-worker-error-light.png); Bausatz `InputCard` in `apps/web/design/kit/`.

| Im Sprint | Nicht im Sprint |
| --- | --- |
| Eingabe per Drag & Drop, Dateiauswahl und Paste, mehrere Dateien zugleich; Größenlimit | Felder von Zertifikaten lesen (S3) |
| Textdekodierung (UTF-8, UTF-16 mit BOM), Unterscheidung Text/binär | |
| toleranter PEM-Scanner mit Reparaturen und dem Listenformat der Vault-CLI | |
| Base64 ohne Header, DER-Sniffing für alle Typen der Architektur | |
| JSON-Walker, Vault-Adapter für JSON und Tabelle, `pem_bundle`, Rollen der Felder | |
| PKCS#7 als Behälter: enthaltene Zertifikate werden eigene Fragmente | |
| Fragmente mit Fundstelle, Sequenzen, Reparaturen, Lesefehlern; Duplikate über SHA-256 des DER zusammenlegen | |
| Private Keys gehen sofort in den Key-Tresor; der Snapshot enthält sie nicht | |
| Bestand: Eingaben hinzufügen, einzeln entfernen, alles leeren | |
| Erkennungs-Zusammenfassung je Eingabe, einfache Liste der Eingabe-Befunde, deutlicher Hinweis bei Private Keys | |
| Vault-Generator: Docker-Setup mit Vault 2.2.2 und Skript für V1–V8; V9 einmalig von Hand | |

**Befunde:** `INPUT.REPAIRED`, `INPUT.UNRECOGNIZED`, `INPUT.UNREADABLE`,
`INPUT.NOT_YET_SUPPORTED`, `INPUT.PKCS7_EXTRA_CONTENT`, `INPUT.LABEL_MISMATCH`,
`INPUT.PRIVATE_KEY`, `INPUT.ENCRYPTED_KEY`, `INPUT.LIMIT_EXCEEDED`,
`CHAIN.DUPLICATE`.

**Korpus:** `formats/` vollständig; `vault/` mit V1–V9.

**Abnahme:**

- [ ] Alle Fälle in `formats/` und `vault/` grün: Behälter, Fragmente, Typen, Vault-Rollen, Reparaturen, Befunde.
- [ ] Jede Vault-Ausgabe V1–V9 ergibt die richtige Zusammenfassung.
- [ ] Ein Test belegt, dass kein Snapshot Bytes eines Private Keys enthält.
- [ ] E2E: Vault-JSON ablegen → Zusammenfassung und Key-Hinweis erscheinen; Eingabe entfernen und Bestand leeren funktionieren.

## S3 · Parser und Detailansicht

**Ziel:** Jedes erkannte Zertifikat, jeder CSR und jeder Key wird gelesen und
verständlich gezeigt (U1).

**Gestaltungsreferenz:** Mockups [03 Bestand mit Laufzeit-Ampel](../design/mockups/03-inventory-light.png), [04 Detailansicht](../design/mockups/04-details-light.png) und [Erweiterungen](../design/mockups/04-details-extensions-light.png), [09 Extreme Daten](../design/mockups/09-extreme-light.png); Bausatz `CertificateDetails`.

| Im Sprint | Nicht im Sprint |
| --- | --- |
| zweistufiges Parsen: ASN.1 mit Byte-Positionen, dann Typ (E3) | Signaturen und Beziehungen (S4) |
| Zertifikate und CSRs mit eigenem Parser (S-03-2, statt `@peculiar/x509`); Namen mit String-Typen; Erweiterungen typisiert | ASN.1-Ansicht (v1) |
| Keys: PKCS#1 und SEC1 nach PKCS#8, nicht extrahierbarer Import, Public Key ablesen (`publicKeySource`) | |
| OID-Verzeichnis mit Namen und Erklärungen DE/EN für die Erweiterungen und Algorithmen des MVP | |
| Fingerprints (SHA-1, SHA-256), Seriennummer hex und dezimal | |
| Laufzeit-Ampel relativ zum Prüfzeitpunkt; Prüfzeitpunkt einstellbar | |
| Bestandsliste mit Typ, Subject und Ampel; Detailansicht mit allen Feldern; fremde Strings sicher dargestellt | |
| Korpus-Generator für Algorithmen und IdM-Formate; Docker-Setup mit Pebble und certbot | |

**Befunde:** `INPUT.EXTENSION_UNREADABLE`, `VALIDITY.EXPIRED`,
`VALIDITY.NOT_YET_VALID`, `VALIDITY.EXPIRES_SOON`.

**Korpus:** `algorithms/`, `idm/`, `letsencrypt/`.

**Abnahme:**

- [ ] Für alle Korpus-Zertifikate stimmen Fingerprints, Seriennummer, Subject, Issuer, SANs und Laufzeit mit `openssl x509 -text` überein.
- [ ] Alle Algorithmen des MVP und alle drei Key-Formate werden gelesen.
- [ ] Steuer- und Bidi-Zeichen in Namen werden sichtbar gemacht, nicht ausgeführt.
- [ ] E2E: Zertifikat ablegen → Details in beiden Sprachen, Ampel passend zum Prüfzeitpunkt.

## S4 · Analyse-Engine

**Ziel:** Der Kern baut Kanten, prüft Signaturen, findet alle Pfade und meldet
die Befunde zu Signaturen und Chain-Aufbau. Die Befundliste in der Oberfläche
wird vollständig.

**Gestaltungsreferenz:** Mockups [06 Befundliste](../design/mockups/06-findings-light.png) und [Referenzbildschirm](../design/mockups/reference-light.png); Bausatz `FindingsList`.

| Im Sprint | Nicht im Sprint |
| --- | --- |
| Index, Kantenkandidaten über Name oder AKI/SKI (E6) | Graph-Darstellung (S5) |
| `crypto`-Adapter mit Prüfer-Verzeichnis (E10): RSA PKCS#1 v1.5 und PSS, ECDSA P-256/384/521, Ed25519 | Pfadvalidierung nach RFC 5280 (v1) |
| Signatur je Kante, Selbstsignatur, CSR-Signatur; Ergebnisse je Kante zwischengespeichert | |
| Pfadsuche mit Zyklusschutz und Tiefenlimit, Platzhalter, Rollen, bevorzugter Pfad | |
| Regel-Framework; Vault-Gegenprobe `issuing_ca` | |
| Befundliste: Schweregrad, Texte DE/EN (was, warum, wie beheben), Quelle; Klick wählt das Objekt im Bestand und in den Details | |
| Leistungstest mit `perf/` | |

**Befunde:** `SIG.INVALID`, `SIG.SELF_INVALID`, `SIG.UNSUPPORTED`,
`SIG.CSR_INVALID`, `CHAIN.ISSUER_MISSING`, `CHAIN.NAME_MISMATCH`,
`CHAIN.KEY_ID_MISMATCH`, `CHAIN.NAME_ENCODING_DIFFERS`, `CHAIN.ORDER`,
`CHAIN.UNRELATED_IN_BUNDLE`, `CHAIN.MULTIPLE_PATHS`, `CHAIN.CYCLE`,
`VAULT.ISSUING_CA_NOT_ISSUER`.

**Korpus:** `broken/` für Signaturen und Chain-Aufbau, ein Fall mit
Cross-Zertifikat, `perf/`.

**Abnahme:**

- [ ] Alle Fälle in `broken/` ergeben genau die erwarteten Befunde; für Signaturfehler stimmt das Ergebnis mit `openssl verify` überein.
- [ ] Alle Fälle aus S2 und S3 haben die erwarteten Pfade.
- [ ] `perf/` (50 Zertifikate) in unter 1 s analysiert.
- [ ] Katalog-Abdeckung grün für alle Codes bis S4.

## S5 · Chain

**Ziel:** Die Pfade des gewählten Objekts erscheinen als Rückgrat vom Root bis
zum Leaf, mit Status je Kante und Knoten (U4). In der Planung am 07.12.2026 so
entschieden statt eines Gesamtgraphen mit elkjs (E19, W10); Details in
[sprint-05-chain.md](sprint-05-chain.md).

**Gestaltungsreferenz:** Mockups [05 Chain mit zwei Pfaden](../design/mockups/05-chain-light.png) und [Referenzbildschirm](../design/mockups/reference-light.png): die Chain als typografisches Rückgrat (E18); Bausatz `Spine`.

| Im Sprint | Nicht im Sprint |
| --- | --- |
| Rückgrat der Auswahl aus den Bausteinen `Spine`, ohne Layout-Bibliothek (E19) | Zeitachse (v1) |
| Knoten mit Rolle, Ampel und Algorithmus; Kanten mit Signatur-, Namens- und AKI/SKI-Status; Status auch ohne Farbe erkennbar | Abgleichskanten CSR ↔ Zertifikat (S6) |
| Platzhalter mit erwartetem Subject, AKI und AIA-URL | |
| mehrere Pfade und Cross-Zertifikate; bevorzugter Pfad hervorgehoben | |
| Keys und CSRs mit gleichem Public Key am Zertifikat (`same-key`, soweit strukturell bekannt) | |
| Tastatur: Knoten durchlaufen, auswählen; Scrollen statt Verschieben und Zoomen | Gesamtgraph aller Objekte, elkjs (E19) |
| gekoppelte Auswahl zwischen Chain, Bestand, Details und Befunden | |

**Abnahme:**

- [ ] Für die Vault-, Let’s-Encrypt- und `broken/`-Fälle zeigt die Chain die erwarteten Knoten, Kanten und Platzhalter.
- [ ] Der Fall mit Cross-Zertifikat zeigt Zweige.
- [ ] Die Chain ist vollständig per Tastatur bedienbar; Kontraste nach WCAG AA in hell und dunkel.

## S6 · Abgleich und MVP-Abnahme

**Ziel:** CSR, Zertifikat und Key lassen sich abgleichen (U3, U7). Das MVP ist
abgenommen.

**Gestaltungsreferenz:** Mockup [07 CSR-Abgleich](../design/mockups/07-comparison-light.png); Bausteine `Tabs` und `Table`.

| Im Sprint | Nicht im Sprint |
| --- | --- |
| Abgleich CSR ↔ Zertifikat: gleicher Key, Subject, SANs übernommen/fehlend/ergänzt, Erweiterungen; Zuordnung automatisch und nach U5 | allgemeine Diff-Ansicht (v1) |
| Key-Abgleich strukturell, sonst per Signatur-Probe im Worker (E9) | Export von Keys (v1) |
| Abgleichstabelle in der Oberfläche; Abgleichskanten im Graph | |
| Abnahme mit deinen echten Vault-Ausgaben in `corpus/local/` | |
| Bedienungs- und Betriebsdoku im englischen README; erstes versioniertes Image | |

**Befunde:** `MATCH.CSR_KEY_DIFFERS`, `MATCH.SAN_MISSING`, `MATCH.SAN_ADDED`,
`MATCH.SUBJECT_CHANGED`, `MATCH.EXTENSION_CHANGED`, `MATCH.KEY_UNMATCHED`,
`MATCH.KEY_CHECK_UNAVAILABLE`.

**Korpus:** `broken/` für den Abgleich (SAN fehlt, Key passt nicht, Subject
verändert); die CSR-Fälle aus V5.

**Abnahme (zugleich MVP-Abnahme):**

- [ ] Alle Korpusfälle grün, Katalog-Abdeckung für alle 34 Codes.
- [ ] V1–V9 und deine Ausgaben in `corpus/local/` werden korrekt als Chain angezeigt.
- [ ] Kein Snapshot, kein Export und keine Ansicht enthält Bytes eines Private Keys.
- [ ] `perf/` weiterhin unter 1 s; Größenbericht dokumentiert.
- [ ] Versioniertes Image in `ghcr.io`, Betrieb im README beschrieben.

## S7 · Quellen-Links und CSR aus Zertifikat (nach dem MVP)

**Ziel:** Version `0.2.0`. Befunde verlinken ihre Quelle zum Nachschlagen, und
aus einem Zertifikat lässt sich ein CSR mit denselben Eigenschaften gewinnen.
Vorentschieden im Gespräch am 07.12.2026, während S6 auf die Endabnahme
wartete; die Planungssession von S7 baut darauf auf und klärt die Details.

**Vorentscheidungen:**

| # | Vorentscheidung |
| --- | --- |
| V-07-1 | S6 und `0.1.0` werden unverändert abgeschlossen; beide Funktionen kommen in S7 (`0.2.0`) |
| V-07-2 | Quellen-Links nur in der Zeile „Source“ der Befunde: RFCs auf `https://www.rfc-editor.org/rfc/rfcNNNN.html#section-X.Y`, Zusätze wie `(a)(2)` als Text dahinter, mehrere Abschnitte je ein Link; X.690 auf `https://www.itu.int/rec/T-REC-X.690`. Neuer Tab mit `rel="noopener noreferrer"` und Symbol für „extern“. Die App selbst stellt weiter keine Anfrage (Navigation, CSP unverändert); README und Leitprinzipien sagen das |
| V-07-3 | „Extract CSR“ bei jedem lesbaren Zertifikat. (a) Liegt der passende Private Key im Bestand und ist importierbar, baut der Worker einen PKCS#10-CSR und signiert ihn; heraus geht nur der CSR (Kopieren, Download `request.csr`). (b) Sonst eine Konfigurationsdatei `request.cnf` für `openssl req` (Download, Kopieren) und der Befehl `openssl req -new -key key.pem -config request.cnf -out request.csr`. Ein neues Schlüsselpaar im Browser gibt es nicht (W5) |
| V-07-4 | Übernommen werden Subject (Reihenfolge wie im Zertifikat), alle SANs, Key Usage, Extended Key Usage, Basic Constraints; nie AKI, SKI, AIA, CRL-Verteilpunkte, Policies, SCTs, Name Constraints, `challengePassword`. Der Dialog zeigt vorher die Liste |
| V-07-5 | `request.cnf`: `[req]` mit `prompt = no`, `[dn]`, `[v3_req]`, `[alt_names]`; Werte für OpenSSL maskiert (`\`, `"`, `#`, `;`, `$`), Steuerzeichen abgelehnt |
| V-07-6 | Signatur bei (a): RSA PKCS#1 v1.5 mit SHA-256, `id-RSASSA-PSS`-Keys mit PSS (**Nachtrag S-07-1:** PSS-Keys liefern die `.cnf`, weil der Worker sie nicht importiert), ECDSA P-256/384/521 mit SHA-256/384/512, Ed25519. Nicht importierbarer Key → (b) mit Begründung. Der Kern bekommt einen DER-Schreiber für PKCS#10 |
| V-07-7 | Nachweis: Rundlauf im Kern (erzeugter CSR ohne `SIG.CSR_INVALID`, Abgleich mit dem Zertifikat ohne unerwartete Befunde) für jeden Korpusfall mit Zertifikat und Key; Gegenprobe mit `openssl req -verify` und `openssl req -config` im Korpus-Werkzeug. Im Sprint zu prüfen: Download über eine `blob:`-URL in drei Browsern ohne CSP-Verstoß |

## S8 · Bereitstellung über GitHub Pages (nach dem MVP)

**Ziel:** Version `0.2.1`. Jedes Release erscheint außer als Image auch auf
GitHub Pages, mit genau den Dateien, die die E2E-Tests im Container geprüft
haben. Angestoßen im Gespräch am 08.12.2026 („Wie kann ich das Tool am besten
bereitstellen?“); Details und Entscheidungen im
[Planungsdokument](sprint-08-github-pages.md).

| Im Sprint | Nicht im Sprint |
| --- | --- |
| Veröffentlichung bei jedem Release-Tag aus dem geprüften Image; manuelle Neuveröffentlichung einer Version | Veröffentlichung von `main`; eigene Domain |
| Schutz vor Einbetten per Skript, weil Pages keine Header setzt | Sicherheits-Header auf Pages |
| U11 entschieden: öffentlich nutzbar, ohne Zusagen | Impressum und Datenschutzerklärung |

**Befunde:** keine neuen Codes.

**Abnahme:** Tag `v0.2.1` mit allen Jobs grün, Image und Pages-Seite mit
`0.2.1`, Analyse auf der Pages-Adresse in drei Browsern ohne CSP-Verstoß,
Hinweis statt App in einem fremden Frame.

## S9 · Algorithmen bewerten (nach dem MVP)

**Ziel:** Version `0.3.0`. Der PKI Inspector bewertet die Algorithmen von Keys
und Signaturen: immer bei P-256-Keys an CAs (Termine von Chrome und
Microsoft), bei RSA unter 2048 Bit und bei SHA-1- oder MD5-Signaturen; auf
Wunsch vorsorglich bei Kurven unter Verdacht und den Quantenfristen der NIST.
Angestoßen am 13.12.2026 durch die Recherche
[Kryptolage Dezember 2026](../recherche/kryptolage-2026-12.md); Details im
[Planungsdokument](sprint-09-algorithmen.md).

| Im Sprint | Nicht im Sprint |
| --- | --- |
| fünf Befunde der Kategorie `algorithm`, drei immer an, zwei hinter dem Schalter „Vorsorgliche Prüfung“ | Trust Store (U2), zlint |
| Quellen mit URL (Chrome, Microsoft, NSA, NIST); Stand der Hinweise | Nachladen aktueller Hinweise |
| Schalter, gespeichert neben Sprache und Theme (W6) | ML-DSA (S10, W7) |

**Befunde:** `ALG.CA_KEY_P256_DISTRUST`, `ALG.RSA_KEY_TOO_SMALL`,
`ALG.SIGNATURE_SHA1`, `ALG.KEY_UNDER_SUSPICION`, `ALG.QUANTUM_DEADLINE`.

**Abnahme:** jeder neue Code mit Korpusfall, Katalog-Abdeckung für 39 Codes;
Schalter wirkt und bleibt gespeichert; Quellen verlinkt ohne Anfrage der App;
E2E in drei Browsern; Image und Pages mit `0.3.0`.

## S10 · ML-DSA (nach dem MVP)

**Ziel:** Version `0.4.0`. Zertifikate, CSRs und Private Keys mit ML-DSA-44,
-65 und -87 (RFC 9881) werden gelesen, geprüft und abgeglichen, in allen drei
Browsern gleich; „Extract CSR“ signiert auch mit ML-DSA-Keys. Vorgezogen nach
W7 (Entscheidung in S9); Details im
[Planungsdokument](sprint-10-ml-dsa.md).

| Im Sprint | Nicht im Sprint |
| --- | --- |
| reines ML-DSA nach RFC 9881 mit `@noble/post-quantum` im Kern | WebCrypto für ML-DSA (R5), SLH-DSA, ML-KEM, HashML-DSA, Composite |
| Private Keys in allen drei Formaten, Abgleich, „Extract CSR“ | neue Befundcodes |
| Korpus mit `node:crypto`, Gegenprobe mit OpenSSL 4.1.1 lokal | Gegenprobe mit OpenSSL in der CI |

**Befunde:** keine neuen Codes; `INPUT.UNREADABLE` mit dem Grund
`key-inconsistent`.

**Abnahme:** ML-DSA-Chains mit „Signature valid“ in drei Browsern, Keys in
drei Formaten abgeglichen, ML-DSA-CSR aus „Extract CSR“ von OpenSSL
angenommen, keine Key-Bytes in Snapshots; Image und Pages mit `0.4.0`.

## Offene Punkte nach Sprint

| Sprint | Punkte aus [offene-punkte.md](../architektur/offene-punkte.md) |
| --- | --- |
| S1 | W6 Einstellungen in `localStorage`, R1 WebCrypto in den Browsern |
| S1b | S-01-10 neu prüfen: entschieden, selbst gehostete Schriften unter OFL-1.1 (S-01b-7) |
| S2 | U4 Bestand anhäufen, U8 verschlüsselte Keys |
| S3 | R3 Byte-Positionen aus `asn1js` |
| S4 | R2 Namensvergleich, R4 Randfälle bei Algorithmen |
| S6 | U5 Gegenüberstellung bei verschiedenen Keys |
| S8 | U11 Zielgruppe (vorgezogen) |
| S9 | W6 Nachtrag (Schalter gespeichert), W7 ML-DSA als S10 |
| S10 | W7 umgesetzt; R5 WebCrypto für ML-DSA (neu) |
| vor v1 | W5 Export und Speichern von Keys, W7 ML-DSA, W8 Quellen der Befunde, U2 Vertrauensanker |
