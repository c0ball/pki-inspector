# Sprint 10: ML-DSA

Stand: 13.12.2026 · abgeschlossen, veröffentlicht als `0.4.0`

## Ziel

Nach diesem Sprint liest und prüft der PKI Inspector Zertifikate, CSRs und
Private Keys mit ML-DSA-44, ML-DSA-65 und ML-DSA-87 nach RFC 9881, in allen
drei Browsern gleich. Private Keys werden abgeglichen, und „Extract CSR“
signiert auch mit einem ML-DSA-Key. Ergebnis ist Version `0.4.0`.

## Scope

| Im Sprint | Nicht im Sprint |
| --- | --- |
| reines ML-DSA-44, -65, -87 (RFC 9881): Signaturen von Zertifikaten und CSRs prüfen (S-10-1) | SLH-DSA, ML-KEM in Zertifikaten, HashML-DSA, Composite- und Hybrid-Zertifikate; sie bleiben benannt, aber ungeprüft |
| Prüfen und Signieren mit `@noble/post-quantum` im Kern (S-10-2, S-10-8) | WebCrypto für ML-DSA (R5, sobald Firefox und Safari es können) |
| Private Keys in allen drei Formaten, Abgleich, Konsistenzprüfung (S-10-3) | neue Befundcodes |
| „Extract CSR“ mit ML-DSA-Key, Hinweis zu OpenSSL 3.5 bei der `.cnf` (S-10-4) | Hinweise zur Unterstützung in Browsern |
| Darstellung mit Sicherheitskategorie und Größen (S-10-6) | eigene Marke „Post-Quanten“ |
| Korpus mit `node:crypto`, Gegenprobe mit OpenSSL lokal (S-10-5) | Gegenprobe mit OpenSSL in der CI |
| Version `0.4.0`; Tag nach Freigabe | |

**Befunde:** keine neuen Codes. `INPUT.UNREADABLE` bekommt den Grund
`key-inconsistent` (S-10-3). `SIG.UNSUPPORTED` und
`MATCH.KEY_CHECK_UNAVAILABLE` entfallen für ML-DSA.

**Gestaltungsreferenz:** kein eigenes Mockup. Die Details bekommen zwei
Zeilen mehr (Sicherheitskategorie, Größen); Chain, Liste und CSR-Dialog
nutzen die vorhandenen Bausteine.

## Vorab geprüft

- **Recherche:** [Kryptolage Dezember 2026](../recherche/kryptolage-2026-12.md);
  W7 ist in S9 neu entschieden (ML-DSA als S10). Vault Enterprise stellt seit
  2.2.0 ML-DSA-Zertifikate aus; der Korpus-Server ist Vault OSS und kann das
  nicht.
- **Browser** (in den Playwright-Browsern geprüft): Chromium 159 kann ML-DSA
  per WebCrypto, Firefox 159 und WebKit (Safari 27.2) melden
  `NotSupportedError`.
- **Node 26** kann ML-DSA per WebCrypto und `node:crypto` (Schlüssel
  erzeugen, signieren, prüfen) und liest die Keys von OpenSSL. Es exportiert
  PKCS#8 nur mit dem Seed.
- **OpenSSL:** lokal 4.1.1 mit ML-DSA und SLH-DSA; Private Keys standardmäßig
  im Format „both“ (`SEQUENCE { seed, expandedKey }`), wahlweise nur Seed
  (`[0]`, 32 Byte) oder nur erweiterter Key. Der CI-Runner (Ubuntu 24.04) hat
  OpenSSL 3.0 ohne ML-DSA.
- **`@noble/post-quantum` 0.8.0:** MIT, vom Autor von `@noble/curves`; Keys aus
  dem Seed (`keygen`), Public Key aus dem erweiterten Key (`getPublicKey`),
  `sign` mit Kontext und Zufallsanteil, `verify`. Braucht `@noble/curves` und
  `@noble/hashes` 2.5.0; das Projekt pinnt `@noble/curves` 2.4.0.
- **Kern heute:** Das OID-Verzeichnis kennt ML-DSA-44/65/87 mit
  `verifiable: false`. Der Parser stuft jede Key-OID unter
  `2.16.840.1.101.3.4.3.` als `ml-dsa` ein, auch SLH-DSA (ab `.20`) und RSA
  bzw. ECDSA mit SHA-3 (`.9` bis `.16`); das wird auf `.17` bis `.19`
  begrenzt. `prepareKey` bereitet nur RSA-, EC- und Ed25519-Keys vor. Der
  Key-Tresor hält nicht exportierbare WebCrypto-Keys.
- **Korpus:** kein Fall mit ML-DSA.

## Entscheidungen

| # | Entscheidung | Begründung |
| --- | --- | --- |
| S-10-1 | Sprint S10 „ML-DSA“ auf `sprint/10-ml-dsa`, Version `0.4.0`. Im Sprint reines ML-DSA-44, -65 und -87 nach RFC 9881: Signaturen von Zertifikaten und CSRs prüfen, Private Keys lesen und abgleichen, „Extract CSR“, Darstellung. Nicht im Sprint: SLH-DSA, ML-KEM in Zertifikaten, HashML-DSA, Composite- und Hybrid-Zertifikate; sie bleiben benannt, aber ungeprüft | ML-DSA stellt Vault Enterprise aus, und es ist das Verfahren, das CA/B Forum und Browser zuerst angehen |
| S-10-2 | Prüfen und Signieren mit `@noble/post-quantum` 0.8.0 in allen Browsern und in Node gleich, nicht mit WebCrypto. `@noble/curves` steigt auf 2.5.0. Neuer offener Punkt R5: auf WebCrypto umsteigen, sobald Firefox und Safari es können | ein Weg statt zwei; gleiche Ergebnisse überall |
| S-10-3 | Private Keys in allen drei Formaten nach RFC 9881 (nur Seed, nur erweiterter Key, beides). Der Public Key entsteht aus dem Seed bzw. aus dem erweiterten Key; der Abgleich läuft wie bei den anderen Keys. Bei „beides“ prüft der Worker, ob Seed und erweiterter Key zusammenpassen; wenn nicht, `INPUT.UNREADABLE` mit dem neuen Grund `key-inconsistent`, der Key wird nicht genutzt. Kein Key-Byte verlässt den Worker | jedes Format, das OpenSSL und Node schreiben; ein widersprüchlicher Key wird nicht still benutzt |
| S-10-4 | „Extract CSR“: Liegt der passende ML-DSA-Key im Bestand, signiert der Worker den CSR damit, reines ML-DSA mit leerem Kontext und Zufallsanteil („hedged“, Standard von FIPS 204). Ohne Key bleibt die `.cnf` gleich; für ML-DSA nennt der Dialog, dass `openssl req` dafür OpenSSL 3.5 oder neuer braucht | gleicher Ablauf wie bei den anderen Keys |
| S-10-5 | Korpus mit `node:crypto` (unabhängig von der Bibliothek der Engine): je Parametersatz Root, Intermediate und Leaf, CSR, Leaf-Key in allen drei Formaten (die Formate schreibt das lokale OpenSSL); gemischte Chains (ML-DSA-Leaf unter ECDSA-P-384-CA, ECDSA-Leaf unter ML-DSA-CA); eine kaputte ML-DSA-Signatur; ein Key „beides“ mit unpassendem Seed. OpenSSL-Werte der Zertifikate vom lokalen OpenSSL 4.1.1. Die CSR-Gegenprobe überspringt ML-DSA, wenn das OpenSSL des Runners es nicht kennt; lokal läuft sie mit 4.1.1, das „Ergebnis“ hält es fest | zwei unabhängige Implementierungen prüfen sich gegenseitig |
| S-10-6 | Darstellung: der Algorithmus heißt in Details, Chain und Liste „ML-DSA-65“ usw. Die Details nennen zusätzlich die Sicherheitskategorie nach FIPS 204 (2, 3 oder 5) und die Größen von Public Key und Signatur in Byte. Keine eigene Marke „Post-Quanten“ | ruhig wie bisher; die Algorithmus-Befunde aus S9 schließen ML-DSA ohnehin aus |
| S-10-7 | Keine neuen Befundcodes und kein Hinweis zur Unterstützung in Browsern. Abnahme mit dem erzeugten Korpus in drei Browsern; echte Ausgaben von Vault Enterprise in `corpus/local/` sind optional, berichtet werden dann nur Ergebnisse | die Lage in den Browsern ist noch unsicher |
| S-10-8 | ML-DSA wird ein Eintrag im Prüfer-Verzeichnis (E10). Prüfen und Signieren laufen direkt im Kern über `@noble/post-quantum/ml-dsa.js`, nicht über `CryptoBackend`, wie die Key-Ableitung mit `@noble/curves`; importiert wird nur das ML-DSA-Modul. Abhängigkeiten exakt gepinnt: `@noble/post-quantum` 0.8.0, `@noble/curves` 2.5.0, `@noble/hashes` 2.5.0, alle MIT. Das Wachstum des Workers steht im „Ergebnis“, ohne feste Grenze (W9). Neue Entscheidung E22 | der Kern bleibt ohne DOM und testbar in Node |
| S-10-9 | Der Key-Tresor hält ML-DSA-Keys als erweiterten Secret Key in Bytes (etwa 2,5 bis 4,9 KB), weil Firefox und Safari ML-DSA nicht als WebCrypto-Key importieren. Die Bytes bleiben im Worker, wo die Eingaben ohnehin liegen; kein Snapshot und keine Ansicht enthält sie. Der Key-Byte-Test aus S6 deckt ML-DSA in allen drei Formaten ab (Seed und erweiterter Key als Hex, Base64, Base64url) | Signieren in „Extract CSR“ braucht die Bytes; die Grenze des Workers bleibt dieselbe |
| S-10-10 | Tests: Tabellen über die drei Parametersätze (Public Key, Private Key in drei Formaten, falsche Längen, Konsistenz, gültige, kaputte und zu kurze Signaturen, CSR-Bau); Korpusfälle nach S-10-5; Gegenprobe im Korpus-Werkzeug; E2E in drei Browsern (ML-DSA-Chain mit „Signature valid“, Key-Abgleich, „Extract CSR“ mit Download, keine CSP-Verstöße, axe); Screenshots hell und dunkel (Details eines ML-DSA-Leafs, gemischte Chain, CSR-Dialog mit ML-DSA-Signatur) | „Signature valid“ in Firefox und WebKit belegt den Weg über die Bibliothek |
| S-10-11 | Reihenfolge: Planungsdokument (nach dem Merge von #25); Abhängigkeiten; Kern (Keys, Prüfer, CSR-Signatur, OID-Verzeichnis, Kategorie); Korpus und Gegenprobe; Worker und Oberfläche; Tests und Baselines; Version `0.4.0`; Doku; Endabnahme; Tag `v0.4.0` nach ausdrücklicher Freigabe | wie in S7 bis S9 |

## Aufgaben

1. **Planungsdokument** als erster Commit; Abschnitt S10 im Sprint-Schnitt;
   Statustabelle nach dem Merge von #25.
2. **Abhängigkeiten:** `@noble/post-quantum` 0.8.0, `@noble/curves` 2.5.0,
   `@noble/hashes` 2.5.0; Lizenzprüfung und Hinweise im Build.
3. **Kern:** ML-DSA nur für die OIDs `.17` bis `.19`; Public Key mit
   Längenprüfung; Private Keys in drei Formaten mit Konsistenzprüfung
   (S-10-3); Prüfer im Verzeichnis (S-10-8); CSR-Signatur (S-10-4);
   Sicherheitskategorie und Größen in den Daten (S-10-6); Key-Tresor mit
   Bytes (S-10-9).
4. **Korpus:** Generator mit `node:crypto`, Key-Formate mit OpenSSL,
   `crosscheck`; Gegenprobe der CSRs mit Erkennung der OpenSSL-Version
   (S-10-5).
5. **Oberfläche:** Kategorie und Größen in den Details, Hinweis zu OpenSSL 3.5
   im CSR-Dialog, Texte DE/EN, Grund `key-inconsistent`.
6. **Tests** und Baselines (S-10-10); Key-Byte-Test erweitert.
7. **Version** `0.4.0`; README.
8. **Doku** nach der Tabelle „Doku-Update-Pflicht“.
9. **Abnahme** durch den Projektinhaber; „Ergebnis“; Tag `v0.4.0` nach
   Freigabe.

## Im Sprint zu prüfen

| Prüfung | Ausweg, falls nein |
| --- | --- |
| Prüft die Bibliothek die von `node:crypto` signierten Zertifikate und CSRs aller drei Parametersätze? | Ursache klären (Kontext, Kodierung); kein Ausweg |
| Nimmt OpenSSL 4.1.1 die im Worker signierten ML-DSA-CSRs an (`openssl req -verify`)? | Fehler im CSR-Bau beheben; kein Ausweg |
| Bleibt die Analyse einer ML-DSA-Chain in Firefox und WebKit flüssig (unter 1 s für den Korpusfall)? | Prüfungen je Kante cachen (gibt es schon) |
| Wie stark wächst der Worker? | nur messen und berichten (W9) |

## Doku-Update-Pflicht

| Datei | Änderung | Wann |
| --- | --- | --- |
| `docs/sprints/README.md` | S10 in Planung, später Stand | nach dem Merge von #25 und nach der Umsetzung |
| `docs/sprints/sprint-schnitt.md` | Abschnitt S10 | mit diesem Planungsdokument |
| `docs/architektur/README.md` | E22 (ML-DSA mit `@noble/post-quantum` im Kern, Key-Tresor mit Bytes); Technologie-Tabelle (Krypto) | Umsetzung |
| `docs/architektur/offene-punkte.md` | W7 umgesetzt; neuer Punkt R5 (WebCrypto für ML-DSA) | Umsetzung |
| `docs/architektur/datenmodell.md` | Sicherheitskategorie und Größen bei ML-DSA-Keys; Grund `key-inconsistent` | Umsetzung |
| `docs/architektur/befundkatalog.md` | `INPUT.UNREADABLE` mit `key-inconsistent`; `SIG.UNSUPPORTED` nicht mehr für ML-DSA | Umsetzung |
| `docs/architektur/testkorpus.md` | ML-DSA-Fälle, Gegenprobe nur lokal | Umsetzung |
| `docs/PKI-Inspector-Anforderungen.md` | ML-DSA seit 0.4.0 | Umsetzung |
| `docs/design/README.md` | Stand nach Sprint 10 | Umsetzung |
| `README.md` | Algorithmen, Grenzen, Version | Umsetzung |
| dieses Dokument | Abschnitt „Ergebnis“ | nach der Umsetzung |

## Abnahme

- [x] ML-DSA-44, -65 und -87: Zertifikate und CSRs zeigen „Signature valid“ in Chromium, Firefox und WebKit; eine kaputte Signatur zeigt `SIG.INVALID`.
- [x] Private Keys in allen drei Formaten werden gelesen und abgeglichen; ein unpassender Key „beides“ meldet `INPUT.UNREADABLE` mit `key-inconsistent`.
- [x] Gemischte Chains (ML-DSA unter ECDSA und umgekehrt) werden geprüft.
- [x] „Extract CSR“ signiert mit einem ML-DSA-Key; der CSR besteht die eigene Prüfung und `openssl req -verify` (lokal, OpenSSL 4.1.1).
- [x] Kein Snapshot und keine Ansicht enthält Bytes eines ML-DSA-Keys.
- [x] Details zeigen Sicherheitskategorie und Größen; keine CSP-Verstöße, axe ohne Verstöße.
- [x] Version `0.4.0`; Endabnahme durch den Projektinhaber am 13.12.2026; Tag `v0.4.0` auf `dc2f5d5` nach ausdrücklicher Freigabe, CI-Lauf 49137893018 mit allen Jobs grün. Image-Tags `0.4.0`, `0.4`, `latest`, `sha-dc2f5d5`, Digest `sha256:452cf143d7d5eed0914789a4e224eaf4b006376b837bb0a9e27e4af748dc1591`, amd64 und arm64 mit Version und Commit in den Labels. Auf Pages in Chromium, Firefox und WebKit geprüft: ML-DSA-65-Chain mit „Signature valid“, Kategorie und Größen in den Details, Key ohne `MATCH`-Befund, About mit `0.4.0` und Commit, keine CSP-Verstöße, Seite und Worker ohne Anfrage.

## Ergebnis

Umgesetzt am 13.12.2026 auf `sprint/10-ml-dsa`, PR #26. Endabnahme am
13.12.2026 bestanden; PR #26 ist gemergt (`dc2f5d5`), der Tag `v0.4.0`
veröffentlicht Image und Pages. In der CI lief die OpenSSL-Gegenprobe mit
OpenSSL 3.0 durch und hat ML-DSA wie geplant übersprungen. Lokal grün: Lint,
Typen, Lint-Probe, 357 Kern- und Korpustests (Abdeckung `packages/core`
94,3 % der Zeilen), 286 Web- und Komponententests, 210 Tests in
`tools/corpus-gen` (die CSR-Gegenprobe mit OpenSSL 4.1.1 auch für ML-DSA), E2E
in drei Browsern (217 bestanden, 5 übersprungen), 100 Screenshot-Tests. Der
Korpus hat 103 Fälle, 6 davon neu. Größen unkomprimiert (gzip): Haupt-Bundle
755,8 KiB (222,3 KiB), Worker 172,6 KiB (57,4 KiB); nach S9 waren es
754,2 KiB und 141,4 KiB (47,9 KiB). Der Worker wächst also um 31 KiB
(gzip 9,5 KiB) für ML-DSA.

### Ergebnisse der Prüfungen

| Prüfung | Ergebnis |
| --- | --- |
| Prüft die Bibliothek, was `node:crypto` signiert? | ja, alle drei Parametersätze, Zertifikate und CSRs; die Korpusfälle liefen auf Anhieb grün |
| Nimmt OpenSSL 4.1.1 die im Worker signierten ML-DSA-CSRs an? | ja, `openssl req -verify` für alle drei Parametersätze; in der CI übersprungen, weil OpenSSL 3.0 ML-DSA nicht kennt |
| Bleibt die Analyse flüssig? | 15 Objekte mit allen ML-DSA-Chains und zwei Keys bis zur Anzeige: Chromium 312 ms, WebKit 301 ms, Firefox 440 ms |
| Wie stark wächst der Worker? | um 31 KiB (gzip 9,5 KiB); das Haupt-Bundle nur um 1,6 KiB für Texte |

### Abweichungen vom Plan

- **Parametertabelle getrennt:** Die Oberfläche las die Parametersätze zuerst
  aus dem Modul mit der Bibliothek und zog sie so in den Hauptthread (+28 KiB).
  Jetzt liegt die Tabelle in `crypto/mldsaParameters.ts` ohne Bibliothek; ein
  Test gleicht sie mit den Längen der Bibliothek ab.
- **Erweiterter Key ohne Seed:** Die Bibliothek leitet den Public Key auch aus
  dem erweiterten Key ab (`getPublicKey`); eine Signatur-Probe ist nicht nötig.
- **Widersprüchlicher Key:** Die Erkennung prüft ihn und macht das Fragment
  „unreadable“ (`key-inconsistent`); er wird gar nicht erst zum Key-Objekt.
- **Public Key:** Ein ML-DSA-Key mit falscher Länge oder mit Parametern im
  AlgorithmIdentifier macht das Objekt unlesbar (`structure-invalid`), wie
  andere Verstöße gegen die Struktur.
- **Key-Byte-Test:** Er nimmt Seed und erweiterten Key direkt aus der Datei,
  weil Node ML-DSA-Keys ohne Seed nicht als PKCS#8 exportiert. Er erwartet
  jetzt genau so viele Key-Objekte, wie der Fall nennt, statt „mindestens
  eins“.
- **Kaputte Signatur:** `broken/ml-dsa-signature-invalid` legt das Leaf wie
  `broken/signature-invalid` in eine eigene Datei, sonst meldet die Engine
  Intermediate und Root als „unrelated in bundle“.

### Offen

- R5: auf WebCrypto umsteigen, sobald Firefox und Safari ML-DSA können.
- Optional: echte Ausgaben von Vault Enterprise mit ML-DSA in `corpus/local/`.
- Aus S8: Impressum und Datenschutzerklärung klärt der Projektinhaber.
