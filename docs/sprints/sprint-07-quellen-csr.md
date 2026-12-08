# Sprint 07: Quellen-Links und CSR aus Zertifikat

Stand: 08.12.2026 · abgeschlossen, veröffentlicht als `0.2.0`

## Ziel

Nach diesem Sprint verlinken Befunde ihre Quelle zum Nachschlagen in einem
neuen Tab, und aus jedem lesbaren Zertifikat lässt sich ein CSR mit denselben
Eigenschaften gewinnen: signiert im Worker, wenn der passende Private Key im
Bestand liegt, sonst als Konfigurationsdatei für `openssl req`. Ergebnis ist
Version `0.2.0`.

## Scope

| Im Sprint | Nicht im Sprint |
| --- | --- |
| Links in der Zeile „Source“ der Befunde (V-07-2, S-07-6) | Links in Erklärungstexten oder im OID-Verzeichnis |
| „Extract CSR“ im Kopf der Zertifikatsdetails mit Dialog (S-07-5) | neues Schlüsselpaar im Browser, Export von Keys (W5) |
| CSR im Worker signiert mit dem Key aus dem Bestand (V-07-3 a) | Signieren mit `id-RSASSA-PSS`-Keys (S-07-1) |
| `.cnf` für `openssl req` mit Befehl, Download und Kopieren (V-07-3 b, V-07-5) | STARTTLS, andere CSR-Werkzeuge als OpenSSL |
| DER-Schreiber für PKCS#10 im Kern; `sign` im `CryptoBackend` | |
| Version `0.2.0`; Tag nach Freigabe | |

**Befunde:** keine neuen Codes.

**Gestaltungsreferenz:** kein eigenes Mockup. Der Dialog folgt dem Baustein
`Dialog` (wie „Check time“), Werte in Mono wie der OpenSSL-Hinweis aus S6,
Links wie die übrigen Textlinks.

## Vorab geprüft

- **Vorentscheidungen** V-07-1 bis V-07-7 im
  [Sprint-Schnitt](sprint-schnitt.md#s7--quellen-links-und-csr-aus-zertifikat-nach-dem-mvp).
- **S6** ist gemergt (PR #16, Stand `3c3cbe3` auf `main`); offen sind der
  lokale Test mit echten Vault-Ausgaben, die Endabnahme und der Tag `v0.1.0`.
- **Keys im Worker:** RSA-Keys sind als `RSASSA-PKCS1-v1_5` mit SHA-256
  importiert, EC-Keys als `ECDSA`, Ed25519 als `Ed25519`, alle nicht
  exportierbar mit dem Recht „sign“. `id-RSASSA-PSS`-Keys importiert der
  Worker nicht.
- **Kern:** Es gibt einen DER-Leser, keinen DER-Schreiber; `CryptoBackend`
  kennt `importKey`, `verify` und `digest`, kein `sign`.
- **Quellen:** Befunde tragen `source` mit `document` und optional `section`
  (z. B. `6.1.3 (a)(1)`, `3 and 4.2`); die Oberfläche zeigt sie als Text.
- **CI:** Der Job `unit` (Ubuntu 24.04, OpenSSL 3.0) führt auch die Tests von
  `tools/corpus-gen` aus; dort kann die Gegenprobe mit `openssl req` laufen.
- **Abhängigkeiten:** keine neuen.

## Entscheidungen

| # | Entscheidung | Begründung |
| --- | --- | --- |
| S-07-1 | **Nachtrag zu V-07-6:** `id-RSASSA-PSS`-Keys liefern wie fehlende Keys die `.cnf` mit Befehl; der Dialog nennt den Grund. RSA-Keys signieren mit PKCS#1 v1.5 und SHA-256, ECDSA P-256/384/521 mit SHA-256/384/512, Ed25519 | der Worker importiert PSS-Keys nicht; es gibt kein Testmaterial für diesen Weg |
| S-07-2 | Versionen: `v0.1.0` kommt nach dem lokalen Test auf den S6-Stand `3c3cbe3`, auch wenn S7 dann schon gemergt ist. Findet der Test Fehler, kommen Korrekturen als eigener PR auf `main` und `v0.1.0` auf diesen Stand. S7 hebt alle `package.json` auf `0.2.0`; den Tag `v0.2.0` setzt Claude nach der Endabnahme und einer ausdrücklichen Freigabe | Tags veröffentlichen Images; der MVP-Stand bleibt eindeutig. **Nachtrag (08.12.2026):** `v0.1.0` entfällt; das MVP wurde mit `0.2.1` abgenommen (siehe S-06-14) |
| S-07-3 | Dateinamen nach dem CN (`api.example.com.csr`, `.cnf`), nur `A–Z a–z 0–9 . _ -`, `*` wird `wildcard`, ohne CN `request`. Der Befehl nutzt dieselben Namen (`openssl req -new -key api.example.com.key -config api.example.com.cnf -out api.example.com.csr`); ein Satz sagt, dass man den Key-Pfad anpasst | Dateien lassen sich zuordnen; nichts Fremdes gerät in Dateinamen oder Befehl |
| S-07-4 | Mit Key: Subject und Erweiterungen byteweise aus dem Zertifikat (String-Typen, Kritikalität). `.cnf`: String-Typen setzt OpenSSL (UTF8String); Attribute ohne OpenSSL-Kurznamen über `oid_section`; mehrwertige RDNs werden einzelne RDNs; SANs DNS, IP, E-Mail, URI, Registered ID, `directoryName` über eigenen Abschnitt, `otherName` nur mit UTF8-Wert. Was nicht exakt übertragen wird, nennt der Dialog | so genau, wie das jeweilige Format erlaubt, und ehrlich, wo nicht |
| S-07-5 | „Extract CSR“ als ruhige Schaltfläche im Kopf der Zertifikatsdetails, unter den Abzeichen. Dialog (Baustein `Dialog`): Liste der übernommenen Eigenschaften; CSR in Mono mit „Copy“, „Download …csr“ und „Signed with the private key from <Eingabe>“; oder `.cnf` in Mono mit „Copy“, „Download …cnf“, dem Befehl mit „Copy“ und dem Grund, warum es keinen CSR gibt (kein Key, nicht importierbar, PSS). Hinweise aus S-07-4 unten | eine Stelle, ein Dialog für beide Fälle |
| S-07-6 | Links: Text `RFC 5280, 6.1.3`, Zusatz `(a)(2)` als Text dahinter, kleines Symbol „extern“; zugänglicher Name „RFC 5280, section 6.1.3 (opens in a new tab)“; mehrere Abschnitte je ein Link; ohne Abschnitt auf das ganze RFC; X.690 auf die Seite der ITU. `target="_blank" rel="noopener noreferrer"` | V-07-2; nachschlagen, ohne die App zu verlassen |
| S-07-7 | Der Kern bekommt einen DER-Schreiber, den CSR-Bau (`buildCsr`), die `.cnf` (`csrConfig`) und die Links (`sourceLinks`); `CryptoBackend` bekommt `sign`; ECDSA-Signaturen werden von r‖s nach DER umgesetzt. Der Worker beantwortet die neue Nachricht `extractCsr(certificate)` mit CSR oder `.cnf`; der Key verlässt den Worker nie | Logik im Kern, testbar in Node; die Oberfläche bekommt nur Text |
| S-07-8 | Tests: Kern (DER-Schreiber, CSR-Bau, Maskierung, Rundlauf über alle Korpusfälle mit Zertifikat und passendem Key, Links aus Quellen); `tools/corpus-gen` (`openssl req -verify` für erzeugte CSRs, `openssl req -new -config` mit erzeugten `.cnf` und einem Test-Key); Komponenten (Dialog beider Fälle, Dateinamen, Links); E2E in drei Browsern (Download mit Inhalt, Kopieren, keine CSP-Verstöße, Link öffnet neuen Tab bei abgefangener Anfrage, axe); Screenshot-Baselines hell und dunkel (beide Dialoge, Befund mit Links). Keine Zwischenabnahme; neue Zustände als Bilder im PR | |
| S-07-9 | Reihenfolge: Planungsdokument mit Nachträgen; Kern (DER-Schreiber, `sign`, CSR, `.cnf`, Links); Worker-Nachricht; Oberfläche (Links, Schaltfläche, Dialog, Download); Tests und Gegenprobe mit OpenSSL; Baselines; Version `0.2.0`; Doku; Endabnahme; Tag nach Freigabe | |

## Aufgaben

1. **Planungsdokument** als erster Commit; Nachtrag V-07-6 im Sprint-Schnitt;
   Statustabelle (S6 gemergt, S7 in Planung).
2. **Kern:** DER-Schreiber; `CryptoBackend.sign`; `buildCsr` mit Signatur je
   Key-Art; `csrConfig` mit Maskierung (V-07-5, S-07-4); Dateinamen (S-07-3);
   `sourceLinks` (S-07-6).
3. **Worker:** Nachricht `extractCsr`; Engine wählt den passenden,
   importierbaren Key (S-07-7).
4. **Oberfläche:** Links in den Befunden; Schaltfläche und Dialog (S-07-5);
   Download über `blob:`; Texte DE/EN.
5. **Tests:** Kern, `tools/corpus-gen` mit OpenSSL, Komponenten, E2E,
   Baselines, axe (S-07-8).
6. **Version** `0.2.0`; README (Links, „Extract CSR“).
7. **Doku** nach der Tabelle „Doku-Update-Pflicht“.
8. **Abnahme** durch den Projektinhaber; „Ergebnis“; Tag `v0.2.0` nach
   Freigabe.

## Im Sprint zu prüfen

| Prüfung | Ausweg, falls nein |
| --- | --- |
| Klappt der Download über eine `blob:`-URL in Chromium, Firefox und WebKit ohne CSP-Verstoß? | `data:`-URL; sonst nur Kopieren |
| Nimmt OpenSSL 3.0 (CI) und 4.1 (lokal) die erzeugte `.cnf` mit `oid_section`, `directoryName` und `otherName` an? | betroffene Teile weglassen und im Dialog nennen |
| Prüft OpenSSL die im Browser signierten CSRs aller Key-Arten (`openssl req -verify`)? | Fehler im DER-Schreiber beheben; kein Ausweg |

## Doku-Update-Pflicht

| Datei | Änderung | Wann |
| --- | --- | --- |
| `docs/sprints/README.md` | S6 gemergt, Stand von S7 | jetzt und nach der Umsetzung |
| `docs/sprints/sprint-schnitt.md` | Nachtrag zu V-07-6 (S-07-1) | mit diesem Planungsdokument |
| `docs/architektur/README.md` | Abschnitt zur CSR-Erzeugung (2.3), `sign` im `CryptoBackend` (5), Links ohne Anfrage der App | Umsetzung |
| `docs/architektur/offene-punkte.md` | W5: CSR ohne Key-Export als Nachtrag | Umsetzung |
| `docs/architektur/befundkatalog.md` | Quellen werden verlinkt | Umsetzung |
| `docs/architektur/testkorpus.md` | Rundlauf und Gegenprobe mit `openssl req` | Umsetzung |
| `docs/design/README.md` | Stand nach Sprint 7 (Dialog, Links) | Umsetzung |
| `README.md` | Links, „Extract CSR“, Version | Umsetzung |
| dieses Dokument | Abschnitt „Ergebnis“ | nach der Umsetzung |

## Abnahme

- [x] Jeder Befund mit Quelle verlinkt sie; der Link öffnet einen neuen Tab, die App stellt keine Anfrage.
- [x] Für jeden Korpusfall mit Zertifikat und passendem Key entsteht ein CSR, den die eigene Prüfung und `openssl req -verify` annehmen und der zum Zertifikat passt.
- [x] Ohne Key entsteht eine `.cnf`, aus der `openssl req` mit einem Test-Key einen CSR mit denselben Eigenschaften baut.
- [x] Download und Kopieren in drei Browsern ohne CSP-Verstoß; axe ohne Verstöße.
- [x] Kein Snapshot und keine Ansicht enthält Bytes eines Private Keys (Tests aus S6 weiter grün).
- [x] Version `0.2.0`; Endabnahme durch den Projektinhaber (08.12.2026).
- [x] Image `0.2.0` in `ghcr.io`: Tag `v0.2.0` auf `2c4ff0e` nach ausdrücklicher Freigabe am 08.12.2026; Image-Tags `0.2.0`, `0.2`, `latest`, Digest `sha256:838b8672519555469d7e7f0b38df87b028899540ff8b448563fcd097375abe6b`.

## Ergebnis

Umgesetzt am 08.12.2026 auf `sprint/07-quellen-csr`, PR #17. Endabnahme am
08.12.2026 bestanden; PR #17 ist gemergt. Lokal grün: Lint, Typen, Lint-Probe, 277 Kern- und
Korpustests (Abdeckung `packages/core` 94,3 % der Zeilen), 265 Web- und
Komponententests, 98 Tests in `tools/corpus-gen` (darunter die Gegenprobe mit
OpenSSL für jeden Korpusfall), E2E in drei Browsern (175 Tests), 84
Screenshot-Tests. Der Korpus hat 94 Fälle, einer neu. Das Haupt-Bundle wuchs
von 730 KB auf 745 KB, der Worker von 132 KB auf 141 KB (unkomprimiert).

### Ergebnisse der Prüfungen

| Prüfung | Ergebnis |
| --- | --- |
| Klappt der Download über eine `blob:`-URL in Chromium, Firefox und WebKit ohne CSP-Verstoß? | ja; die E2E-Tests laden `.csr` und `.cnf` in allen drei Browsern herunter und prüfen den Inhalt, ohne CSP-Verstoß |
| Nimmt OpenSSL 3.0 (CI) und 4.1 (lokal) die erzeugte `.cnf` mit `oid_section`, `directoryName` und `otherName` an? | ja, lokal mit 4.1.1 für jedes Zertifikat des Korpus; die CI prüft dasselbe mit 3.0. Zwei Grenzen von OpenSSL: Ein leeres Subject geht nur mit `-subj /` (der Befehl enthält es dann), und Werte über den Obergrenzen (64 Zeichen für CN, O, OU) lehnt OpenSSL ab; der Dialog sagt das |
| Prüft OpenSSL die im Browser signierten CSRs aller Key-Arten (`openssl req -verify`)? | ja, für alle 26 Paare aus Zertifikat und Key im Korpus (13 EC, 10 RSA, 3 Ed25519) |

### Abweichungen vom Plan

- **Leeres Subject:** Der Befehl bekommt `-subj /`, weil OpenSSL aus einer
  Konfiguration keinen leeren DN baut (Let's-Encrypt-Leafs).
- **Werte über OpenSSLs Obergrenzen** behalten die `.cnf`, mit dem Hinweis
  `value-too-long`; die Gegenprobe erwartet dort „string too long“.
- **Neuer Korpusfall `formats/names-csr-config`** mit allen Namensarten; er
  deckte zwei Lücken aus S3 auf (unten).
- **Dialog-Baustein:** `Dialog` hat die Breite `wide` (46 rem) für 64 Zeichen
  PEM pro Zeile.
- **Quellen-Links** sind immer unterstrichen; axe verlangt im Fließtext mehr
  als Farbe.

### Unterwegs behobene Fehler

- **Anzeige gepunkteter Attributtypen (aus S3):** Ein Attribut ohne Kurznamen
  erschien als Klartext; RFC 4514 (2.4) und OpenSSL schreiben `1.2.3=#…` mit
  der Kodierung. `NameInfo.rdns` trägt dafür `encoded`.
- **Korpus-Test (aus S3):** Er kannte `directoryName` und `otherName` in den
  SANs nicht, weil kein Fall sie enthielt; jetzt in OpenSSLs Schreibweise.
- **Felder mit langen Beschriftungen (aus S3):** Eine lange OID lief in der
  Detailansicht in ihren Wert; die Beschriftung bricht jetzt um.
- **CodeQL** meldete einen regulären Ausdruck mit polynomiellem Backtracking
  (`js/polynomial-redos`) beim Abtrennen der Abschnittsnummer einer Quelle;
  dieselbe Form hatte das Kürzen der Dateinamen aus dem CN. Beides läuft jetzt
  in einem Durchlauf ohne Backtracking, mit Tests über 100 000 Zeichen.
- Im Dialog brach der Befehl nach Bindestrichen um und die `.cnf` mitten in
  Zeilen; jetzt bricht der Befehl nur zwischen Wörtern, Dateien scrollen
  seitlich.

### Offen

- Signieren mit RSA-PSS-Keys (S-07-1), falls es gebraucht wird.
