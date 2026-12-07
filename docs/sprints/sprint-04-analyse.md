# Sprint 04: Analyse-Engine

Stand: 07.12.2026 · abgestimmt

## Ziel

Nach diesem Sprint baut der Kern Kanten zwischen Zertifikaten, prüft Signaturen,
findet alle Pfade, bestimmt Rollen und meldet die Befunde zu Signaturen und
Chain-Aufbau. Die Befundliste in der Oberfläche ist vollständig, mit Filtern
nach Schweregrad. Die Darstellung als Graph folgt in S5.

## Scope

| Im Sprint | Nicht im Sprint |
| --- | --- |
| Index, Kantenkandidaten über normalisierten Namen oder AKI/SKI (E6) | Graph-Darstellung (S5) |
| `crypto`-Adapter mit Prüfer-Verzeichnis (E10): RSA PKCS#1 v1.5 und PSS, ECDSA P-256/384/521, Ed25519; Zwischenspeicher je Kante | Pfadvalidierung nach RFC 5280 (v1) |
| Signatur je Kante, Selbstsignatur, CSR-Signatur | Abgleich CSR ↔ Zertifikat und Key ↔ Objekt mit `MATCH.*`, U5 (S6) |
| Namensvergleich nach RFC 5280, 7.1 (R2) | Vertrauensanker (U2, vor v1) |
| Pfadsuche mit Zyklusschutz und Tiefengrenze, Platzhalter, Rollen, bevorzugter Pfad, `same-key`-Kanten | Best-Practice-Regeln, z. B. SHA-1 (v1) |
| Regel-Framework; Vault-Gegenprobe `issuing_ca` | |
| Befundliste nach Mockup 06 mit Filtern; Rollen, Signatur-Abzeichen und Abschnitt „Aussteller“ in den Details | |
| Generatoren schreiben Aliase und Pfade für alle Fälle; `broken/` für Signaturen und Chain, Cross-Zertifikat, `perf/`; Gegencheck jeder Kante mit `openssl verify` | |
| Sprachtexte von React Aria auf Deutsch und Englisch begrenzen | |

Bezug zu den Anforderungen: Chain-Aufbau und Signaturen (Must), Laufzeit-Ampel
mit Schwelle, Befunde mit Erklärung und Quelle.

**Befunde:** `SIG.INVALID`, `SIG.SELF_INVALID`, `SIG.UNSUPPORTED`,
`SIG.CSR_INVALID`, `CHAIN.ISSUER_MISSING`, `CHAIN.ROOT_MISSING` (neu, S-04-6),
`CHAIN.NAME_MISMATCH`, `CHAIN.KEY_ID_MISMATCH`, `CHAIN.NAME_ENCODING_DIFFERS`,
`CHAIN.ORDER`, `CHAIN.UNRELATED_IN_BUNDLE`, `CHAIN.MULTIPLE_PATHS`,
`CHAIN.CYCLE`, `VAULT.ISSUING_CA_NOT_ISSUER`.

**Gestaltungsreferenz:** Mockups [06 Befundliste](../design/mockups/06-findings-light.png)
und [Referenzbildschirm](../design/mockups/reference-light.png); Bausatz
`FindingsList`. Signatur-Abzeichen und „In keinem Pfad“ wie in
[04 Detailansicht](../design/mockups/04-details-light.png).

## Vorab geprüft

- **Architektur und Sprint-Schnitt** gelten. Ergänzungen: `CHAIN.ROOT_MISSING`
  als neuer Code (S-04-6), Schwelle von `VALIDITY.EXPIRES_SOON` relativ zur
  Laufzeit (S-04-8). Befundkatalog und offene Punkte sind mit diesem Dokument
  angepasst.
- **Offene Punkte:** R2 (Namensvergleich), R4 (Algorithmen) und U13 (Schwelle)
  werden hier entschieden. U5 ist erst für die Planung des Abgleichs (S6)
  fällig, U2 vor v1.
- **Datenmodell:** `Graph`, `GraphNode`, `GraphEdge`, `IssuerChecks`,
  `ChainPath` und `Role` stehen in `docs/architektur/datenmodell.md` und als
  Typen im Kern; die Engine liefert bisher einen leeren Graph. Key-Rollover und
  bevorzugter Pfad waren für S4 offen (S-04-5, S-04-11).
- **Korpus:** Kein Fall nennt bisher `aliases` oder `paths`; die Abnahme
  verlangt die Pfade aller Fälle aus S2 und S3 (S-04-9).
- **Krypto:** R1 belegt, dass alle drei Browser die Signaturen des MVP prüfen.
  `CryptoBackend` kennt bisher `digest` und `importKey("pkcs8")`.
- **Abhängigkeiten:** `@react-aria/optimize-locales-plugin` 2.1.1
  (02.12.2026) ist frei von der Mindestwartezeit von pnpm; die Lizenz prüft die
  Umsetzung gegen die Allow-Liste.

## Entscheidungen

| # | Entscheidung | Begründung |
| --- | --- | --- |
| S-04-1 | Voller Scope aus dem Sprint-Schnitt in einem Sprint. Branch `sprint/04-analyse`, Dokument `sprint-04-analyse.md`, Entscheidungen `S-04-N`; Planungsdokument als erster Commit, Push und Draft-PR nach Freigabe. `same-key`-Kanten (Key oder CSR mit gleichem SPKI-Hash wie ein Zertifikat) baut schon der Kern | ein Vergleich der SPKI-Hashes; S5 zeigt sie, S6 baut den Abgleich darauf |
| S-04-2 | **Entscheidet R4, zu E10:** Prüfung im Worker über WebCrypto; `CryptoBackend` bekommt `importKey("spki")` und `verify`. RSA PKCS#1 v1.5 und PSS mit allen Hashes des MVP, ECDSA P-256/384/521 (DER-Signatur nach r‖s umgesetzt), Ed25519. RSA 2048–4096 Bit garantiert und getestet; 1024 und 8192 Bit werden geprüft, wenn der Browser sie annimmt. Scheitert der Import oder ist der Algorithmus fremd (Ed448, Brainpool, DSA, ML-DSA): `SIG.UNSUPPORTED`, nie „ungültig“. SHA-1 wird geprüft, ohne Befund. Ergebnisse je Kante (Kind und SPKI des Ausstellers) zwischengespeichert, über Neuberechnungen hinweg | „nicht prüfbar“ statt „ungültig“ (E10); Best-Practice-Regeln kommen in v1 |
| S-04-3 | **Entscheidet R2:** Namensvergleich je RDN, mehrwertige RDNs als Menge; je Attribut gleicher Typ, Werte nach Unicode-NFKC, Kleinschreibung, zusammengefassten Leerzeichen und ohne Ränder, unabhängig vom String-Typ. Gleiche Bytes: `match`; nur normalisiert gleich: `match-encoding-differs` und `CHAIN.NAME_ENCODING_DIFFERS`. `NameInfo.normalized` kommt zurück | das Wesentliche aus RFC 4518 ohne die volle Stringprep-Tabelle |
| S-04-4 | Kantenkandidat, wenn der normalisierte Name passt oder AKI = SKI (E6). Hat ein Kind mindestens eine Kante mit gültiger Signatur, kommen Befunde nur aus diesen: `CHAIN.KEY_ID_MISMATCH` (Name passt, AKI ≠ SKI), `CHAIN.NAME_MISMATCH` (AKI = SKI, Name anders), `CHAIN.NAME_ENCODING_DIFFERS`; gescheiterte Kandidaten bleiben als Kante im Graph, ohne Befund. Kandidaten, aber keiner gültig: `SIG.INVALID` je Kandidat. Kein Kandidat (und nicht selbst ausgestellt): Platzhalter mit `CHAIN.ISSUER_MISSING` oder `CHAIN.ROOT_MISSING` | keine Fehlalarme bei CA-Rotation, wo alter und neuer Aussteller gleich heißen |
| S-04-5 | Rollen nach dem Datenmodell. Sonderfälle: selbst ausgestellte CA, deren Selbstsignatur scheitert, die aber eine andere CA im Bestand signiert hat (Key-Rollover): Intermediate, ohne `SIG.SELF_INVALID`. Selbst ausgestellte CA mit ungültiger Selbstsignatur ohne anderen Aussteller: Root mit `SIG.SELF_INVALID`. Selbstsigniertes v1-Zertifikat ohne Erweiterungen: Root, wenn die Selbstsignatur gültig ist. Rollen ersetzen in Objektliste, Fragmentzeilen und Details die vorläufige Typangabe aus S3 | RFC 5280, 6.1: selbst ausgestellte Zertifikate beim Schlüsselwechsel; alte Roots ohne Basic Constraints |
| S-04-6 | `CHAIN.ISSUER_MISSING` wird aufgeteilt: Endet ein Pfad an einem Intermediate (CA, nicht selbst ausgestellt), fehlt vermutlich die Root: `CHAIN.ROOT_MISSING` (Hinweis). Endet er an einem Leaf oder fehlt mitten im Pfad etwas: `CHAIN.ISSUER_MISSING` (Warnung) | in Server-Bundles (certbots `fullchain.pem`) fehlt die Root gewollt; ohne Vertrauensanker (U2) nur als Faustregel möglich |
| S-04-7 | `VAULT.ISSUING_CA_NOT_ISSUER` nur innerhalb derselben Vault-Antwort (JSON oder Tabelle), wenn `certificate` und `issuing_ca` dort stehen und `issuing_ca` keine gültige Kante zu `certificate` hat; Bezug auf beide Objekte | Mockup 06; typisch nach CA-Rotation |
| S-04-8 | **Entscheidet U13:** `VALIDITY.EXPIRES_SOON`, wenn die Restlaufzeit unter min(30 Tage, ⅓ der Gesamtlaufzeit) liegt; `threshold` nennt die tatsächliche Schwelle in Tagen; die Ampel folgt derselben Regel | 90-Tage-Zertifikate wie bisher; Kurzzeit-Zertifikate ohne Dauerwarnung |
| S-04-9 | Jeder Generator schreibt `aliases` und `paths` für seine Fälle; alle Fälle werden neu erzeugt, auch Vault. `crosscheck` hält für jede erwartete Kante das Ergebnis von `openssl verify -partial_chain` fest; der Korpus-Test vergleicht es mit dem Signaturstatus der Engine | die Generatoren kennen die Struktur, die sie bauen; Abnahme „Signaturfehler stimmen mit `openssl verify` überein“ |
| S-04-10 | `@react-aria/optimize-locales-plugin` 2.1.1 als Dev-Abhängigkeit: von React Aria bleiben die Texte auf Deutsch und Englisch. Lizenz gegen die Allow-Liste; ein Test belegt, dass Kalender und Datumsfeld in beiden Sprachen beschriftet sind | das Haupt-Bundle wuchs in S3 um 262 KB, vor allem durch diese Texte |
| S-04-11 | Pfadsuche als Tiefensuche über Kanten mit gültiger oder nicht prüfbarer Signatur, von jedem Leaf und jedem Zertifikat, das kein anderes als Aussteller nutzt; Ende an Root, Platzhalter, Zyklus (`CHAIN.CYCLE`) oder Tiefengrenze 10. Mehr als ein Pfad je Startpunkt: `CHAIN.MULTIPLE_PATHS`. Bevorzugt: endet an einer Root im Bestand vor einem Platzhalter; alle Signaturen prüfbar; kürzer; Spitze läuft später ab; kleinere ID | deterministisch; entspricht dem, was Clients meist bauen |
| S-04-12 | `CHAIN.ORDER`: in einer geordneten Sequenz steht der Aussteller eines Zertifikats vor ihm; je Sequenz einmal, Bezug erste falsche Stelle; nicht bei PKCS#7; eine fehlende Root zählt nicht. `CHAIN.UNRELATED_IN_BUNDLE`: in einer Sequenz mit Leaf jedes Zertifikat, das auf keinem Pfad eines Leafs dieser Sequenz liegt, PKCS#7 eingeschlossen; Sequenzen ohne Leaf (z. B. `ca_chain`) nicht. `CHAIN.DUPLICATE` wie in S2 | Regel der Sequenz aus dem Datenmodell |
| S-04-13 | Oberfläche: Befundliste nach Mockup 06 mit Filtern „Alle, Fehler, Warnungen, Hinweise“ samt Zahlen; Befunde zu Kanten nennen „Kind → Aussteller“, Platzhalter das erwartete Subject. Rollen statt vorläufiger Typangabe. Details: Signatur-Abzeichen (gültig, ungültig, nicht prüfbar), „In keinem Pfad“, neuer Abschnitt „Aussteller“ mit den Kandidaten und ihren Prüfungen (Name, Key-ID, Signatur). Chain-Panel bleibt leer bis S5 | Mockup 04 und 06; erklärt fehlende Pfade auch ohne Graph |
| S-04-14 | Neue Fälle in `broken/`: falsche Signatur; falsche Selbstsignatur einer Root; AKI ≠ SKI bei passendem Namen; AKI = SKI bei anderem Namen; gleicher Name in PrintableString und UTF8String; Bundle in falscher Reihenfolge; fremdes Zertifikat im Bundle; Leaf ohne Intermediate und Intermediate ohne Root; Zyklus aus zwei Cross-Zertifikaten; CSR mit kaputter Signatur; Vault-Antwort nach CA-Rotation mit falschem `issuing_ca`; Key-Rollover (alte Root signiert neue Root). Dazu `algorithms/cross-signed` (zwei Pfade) und `perf/` (50 Zertifikate in mehreren Chains). Generatoren `src/parsing.ts` und `src/analysis.ts` | jeder Code hat einen Fall; Vault-Rotation ist der Alltagsfall |
| S-04-15 | `perf/` in Node unter 1 s einschließlich aller Signaturen; Kerntest in der CI mit dreifachem Spielraum. Ein E2E-Test misst die Zeit bis zum vollständigen Snapshot in drei Browsern und meldet sie, ohne Grenze | Qualitätsziel der Architektur (Abschnitt 6) |
| S-04-16 | Parameter und Bezüge der neuen Befunde siehe Tabelle unten; Texte DE/EN schreibt die Umsetzung und legt sie im PR zur Durchsicht vor | wie S-03-23 |
| S-04-17 | Reihenfolge: Krypto und Signaturen; Namensvergleich, Kanten, Rollen, Pfade; Regeln und Befunde; Generatoren mit Aliasen, Pfaden und neuen Fällen, alles neu erzeugt und mit OpenSSL abgeglichen; Plugin für die Sprachtexte; Oberfläche; Tests, Baselines, Doku; Endabnahme. Keine Zwischenabnahme, keine neuen Mockups | der Abschnitt „Aussteller“ folgt dem Muster der übrigen Abschnitte |

### Parameter der Befunde

| Code | Bezug | Parameter |
| --- | --- | --- |
| `SIG.INVALID` | Kante (Kind → Kandidat) | `algorithm` |
| `SIG.SELF_INVALID` | Objekt | `algorithm` |
| `SIG.UNSUPPORTED` | Kante oder Objekt | `algorithm`, `reason` (`algorithm-unknown`, `key-import-failed`) |
| `SIG.CSR_INVALID` | Objekt | `algorithm` |
| `CHAIN.ISSUER_MISSING`, `CHAIN.ROOT_MISSING` | Kante zum Platzhalter | `expectedSubject`, `aki`, `aia` (erste CA-Issuers-URL, falls vorhanden) |
| `CHAIN.NAME_MISMATCH` | Kante | `issuerName`, `subjectName` |
| `CHAIN.KEY_ID_MISMATCH` | Kante | `aki`, `ski` |
| `CHAIN.NAME_ENCODING_DIFFERS` | Kante | `childType`, `issuerType` (String-Typen) |
| `CHAIN.ORDER` | Fragment (erste falsche Stelle) | `issuerAt` (Fundstelle des zu früh stehenden Ausstellers) |
| `CHAIN.UNRELATED_IN_BUNDLE` | Fragment | – |
| `CHAIN.MULTIPLE_PATHS` | Objekt (Startpunkt) | `count` |
| `CHAIN.CYCLE` | Objekte des Zyklus | `length` |
| `VAULT.ISSUING_CA_NOT_ISSUER` | Kante `certificate` → `issuing_ca` | – |
| `VALIDITY.EXPIRES_SOON` | Objekt | `threshold` jetzt die tatsächliche Schwelle (S-04-8) |

### Versionen

| Paket | Version | Lizenz | Ort |
| --- | --- | --- | --- |
| `@react-aria/optimize-locales-plugin` | 2.1.1 | laut Allow-Liste zu prüfen | `apps/web`, Dev |

## Aufgaben

1. **Planungsdokument** als erster Commit; Statustabelle; Befundkatalog und
   offene Punkte (R2, R4, U13) angepasst.
2. **Krypto:** `CryptoBackend` mit `importKey("spki")` und `verify`;
   Prüfer-Verzeichnis je Signaturalgorithmus; ECDSA DER → r‖s; Zwischenspeicher
   (S-04-2).
3. **Analyse:** Namensvergleich (S-04-3); Index und Kanten (S-04-4); Rollen
   (S-04-5); Pfade, Platzhalter, bevorzugter Pfad (S-04-11); `same-key`.
4. **Regeln und Befunde:** Regel-Framework; die 14 Codes mit Texten DE/EN;
   Vault-Gegenprobe (S-04-7); Schwelle aus S-04-8.
5. **Korpus:** `aliases` und `paths` in allen Generatoren; neue Fälle nach
   S-04-14; `crosscheck` mit `openssl verify` je Kante; alle Fälle neu erzeugt;
   Abdeckung `packages/core` ≥ 90 %; Leistungstest (S-04-15).
6. **Sprachtexte von React Aria** begrenzen (S-04-10).
7. **Oberfläche** nach S-04-13; Texte DE/EN.
8. **Tests der Oberfläche:** Komponententests, E2E in drei Browsern,
   Screenshot-Baselines, axe.
9. **Doku** nach der Tabelle „Doku-Update-Pflicht“.
10. **Abnahme** durch den Projektinhaber; „Ergebnis“ in diesem Dokument.

## Tests und Korpus

- **Korpus:** alle Fälle mit `aliases`, `paths` und dem Gegencheck jeder Kante
  mit `openssl verify`; neue Fälle nach S-04-14.
- **Unit (Node):** Prüfer je Algorithmus (gültig, verändert, falscher Key,
  fremder Algorithmus); Namensvergleich mit String-Typen, Groß- und
  Kleinschreibung, Leerzeichen, mehrwertigen RDNs; Kanten bei CA-Rotation;
  Rollen-Sonderfälle; Pfade mit Zyklus und Tiefengrenze; Wahl des bevorzugten
  Pfads; Schwelle an den Grenzen; Katalog-Abdeckung für alle Codes bis S4.
- **Leistung:** `perf/` unter 1 s in Node (S-04-15).
- **Komponenten (Browser-Modus):** Filter der Befundliste, Rollen in Liste und
  Details, Signatur-Abzeichen, Abschnitt „Aussteller“, Auswahl über Befunde zu
  Kanten.
- **E2E (drei Browser):** Signaturprüfung je Algorithmus des MVP; RSA 1024 und
  8192 Bit (S-04-2); Vault-Rotation zeigt `VAULT.ISSUING_CA_NOT_ISSUER`;
  Zeitmessung `perf/`; keine CSP-Verstöße, keine Anfragen.
- **Screenshot-Tests:** Befundliste mit Filtern, Details mit Rolle,
  Signatur-Abzeichen und Abschnitt „Aussteller“, hell und dunkel.

## Im Sprint zu prüfen

| Prüfung | Ausweg, falls nein |
| --- | --- |
| Prüfen Chromium, Firefox und WebKit RSA-Signaturen mit 1024 und 8192 Bit? | `SIG.UNSUPPORTED` mit `key-import-failed` für diese Größen im betroffenen Browser |
| Lässt sich die Rollover-Kette so erzeugen, dass `openssl verify` beide Pfade bestätigt? | Baukasten nutzen und nur die Kanten einzeln gegenprüfen |
| Hält das Plugin für die Sprachtexte die CSP-Hashes aus E14 stabil? | Hashes neu bestimmen; E2E-Test auf CSP-Verstöße entscheidet |

## Doku-Update-Pflicht

| Datei | Änderung | Wann |
| --- | --- | --- |
| `docs/sprints/README.md` | Stand von S4 | jetzt und nach der Umsetzung |
| `docs/architektur/offene-punkte.md` | R2, R4, U13 entschieden | mit diesem Planungsdokument |
| `docs/architektur/befundkatalog.md` | `CHAIN.ROOT_MISSING`, Aufteilung entschieden, Schwelle von `VALIDITY.EXPIRES_SOON` | mit diesem Planungsdokument |
| `docs/architektur/befundkatalog.md` | Parameter der neuen Codes | Umsetzung |
| `docs/architektur/datenmodell.md` | `normalized` zurück, Rollen-Sonderfälle, Regel des bevorzugten Pfads, Ampel-Schwelle | Umsetzung |
| `docs/architektur/README.md` | Analyse-Engine (2.3) nach dem Stand der Umsetzung; Krypto in Abschnitt 5 | Umsetzung |
| `docs/architektur/testkorpus.md` | `aliases`, `paths`, Gegencheck mit `openssl verify`, neue Fälle, `perf/` | Umsetzung |
| `docs/design/README.md` | Stand von Mockup 06; Abschnitt „Aussteller“ | Umsetzung |
| `corpus/README.md` | Pfade, neue Generatoren und Fälle (englisch) | Umsetzung |
| dieses Dokument | Abschnitt „Ergebnis“ | nach der Umsetzung |

## Abnahme

- [ ] Alle Fälle in `broken/` ergeben genau die erwarteten Befunde; für Signaturfehler stimmt das Ergebnis mit `openssl verify` überein.
- [ ] Alle Fälle aus S2, S3 und S4 haben die erwarteten Pfade.
- [ ] `perf/` (50 Zertifikate) in unter 1 s analysiert.
- [ ] Katalog-Abdeckung grün für alle Codes bis S4; Abdeckung `packages/core` ≥ 90 %.
- [ ] E2E in drei Browsern: Signaturen aller Algorithmen des MVP; Vault-Rotation zeigt `VAULT.ISSUING_CA_NOT_ISSUER`; Filter der Befundliste; keine CSP-Verstöße, keine Anfragen nach dem Laden.
- [ ] Screenshot-Baselines für Befundliste und Details; axe ohne Verstöße.
- [ ] Haupt-Bundle mit begrenzten Sprachtexten; Kalender und Datumsfeld in beiden Sprachen beschriftet.
- [ ] Endabnahme durch den Projektinhaber.

## Ergebnis

Nach der Umsetzung: was abweicht, was offen bleibt, was in spätere Sprints wandert.
