# Sprint 03: Parser und Detailansicht

Stand: 07.12.2026 · abgestimmt

## Ziel

Nach diesem Sprint wird jedes erkannte Zertifikat, jeder CSR und jeder Key
gelesen und verständlich gezeigt (U1). Der Bestand listet die Objekte mit Typ,
Name und Laufzeit-Ampel; die Detailansicht zeigt alle Felder samt Erklärung der
Erweiterungen. Der Prüfzeitpunkt lässt sich einstellen. Signaturen, Beziehungen
und Rollen folgen in S4.

## Scope

| Im Sprint | Nicht im Sprint |
| --- | --- |
| eigener Parser für Zertifikate und CSRs auf dem DER-Leser aus S2, mit Byte-Positionen und String-Typen der Namen | Signaturen, Kanten, Pfade, Rollen Root/Intermediate/Leaf (S4) |
| alle Erweiterungen aus RFC 5280, 4.2 typisiert, dazu SCT-Liste und Precertificate Poison | ASN.1-Ansicht (v1) |
| Keys: Felder lesen, fehlenden Public Key ableiten (`@noble/curves`), PKCS#1 und SEC1 nach PKCS#8, nicht extrahierbarer Import im Worker | Signatur-Probe mit dem Key (S4); Entschlüsseln verschlüsselter Keys (v2) |
| OID-Verzeichnis mit Namen und Erklärungen DE/EN | Vergleichsform der Namen nach RFC 5280, 7.1 (S4, R2) |
| Fingerprints (SHA-1, SHA-256), Seriennummer hex und dezimal | Befunde zu Best Practices, z. B. negative Seriennummer (v1) |
| Laufzeit-Ampel und `VALIDITY.*` relativ zum Prüfzeitpunkt; Prüfzeitpunkt einstellbar | Leistungsfall `perf/` mit 50 Zertifikaten (S4) |
| Bestand nach Mockup 03, Detailansicht nach Mockup 04, neue Mockups und Ansichten für CSR und Key | Filter der Befundliste (S4) |
| Erkennung für `ipa cert-show` | Aufteilen des Bundles |
| Korpus `algorithms/`, `broken/` (Anfang), `formats/names-*`, `idm/`, `letsencrypt/` mit Pebble; Abgleich aller Korpus-Zertifikate mit OpenSSL | echte Let’s-Encrypt-Chains |

Bezug zu den Anforderungen: U1 (Objekte lesen und verständlich zeigen),
Laufzeit-Ampel, fremde Strings sicher darstellen, Leitprinzip Datenschutz
(Keys verlassen den Worker nie, auch nicht als `CryptoKey`).

**Befunde:** `INPUT.EXTENSION_UNREADABLE`, `VALIDITY.EXPIRED`,
`VALIDITY.NOT_YET_VALID`, `VALIDITY.EXPIRES_SOON`; neuer Grund
`structure-invalid` für `INPUT.UNREADABLE`.

**Gestaltungsreferenz:** Mockups [03 Bestand mit Laufzeit-Ampel](../design/mockups/03-inventory-light.png),
[04 Detailansicht](../design/mockups/04-details-light.png) und
[Erweiterungen](../design/mockups/04-details-extensions-light.png),
[09 Extreme Daten](../design/mockups/09-extreme-light.png); Bausatz
`CertificateDetails` und `validity.ts` in `apps/web/design/kit/`. Signatur-
Abzeichen, Rollen und Chain aus den Mockups bleiben für S4 und S5.

## Vorab geprüft

- **Architektur und Sprint-Schnitt** gelten mit einer Änderung: Statt `asn1js`
  und `@peculiar/x509` liest ein eigener Parser auf dem DER-Leser aus S2
  (S-03-2). E3, E4, 2.2 und Abschnitt 5 der Architektur sind mit diesem
  Dokument angepasst; R3 ist damit entschieden.
- **Datenmodell:** Die Typen für Zertifikat, CSR, Key, Namen, Erweiterungen und
  Public Key stehen schon in `packages/core/src/model/objects.ts`. S3 füllt sie,
  ersetzt `UnparsedObject` (S-03-11) und ergänzt `publicKeySource: 'derived'`
  sowie `importable`.
- **Offene Punkte:** R3 wird hier entschieden. Die übrigen offenen Punkte sind
  erst für S4 oder vor v1 fällig.
- **Abhängigkeiten:** `@noble/curves` 2.5.0 erschien am 07.12.2026 und
  unterschreitet die Mindestwartezeit von pnpm; 2.4.0 (MIT, 27.08.2026, mit
  `@noble/hashes` 2.4.0) ist frei. `@internationalized/date` 3.12.4
  (Apache-2.0, 08.10.2026) ist schon als Unterabhängigkeit von React Aria im
  Lockfile.
- **Werkzeuge:** Lokal steht OpenSSL 4.1.1 (Homebrew) für Generator und Abgleich
  bereit.
- **Gestaltung:** Für CSR und Key gibt es kein Mockup; der Bausatz hat nur
  `CertificateDetails`. `UnsafeText` aus S1b macht Steuer-, Bidi- und
  unsichtbare Zeichen schon sichtbar.

## Entscheidungen

| # | Entscheidung | Begründung |
| --- | --- | --- |
| S-03-1 | Voller Scope aus dem Sprint-Schnitt in einem Sprint. Branch `sprint/03-parser`, Dokument `sprint-03-parser.md`, Entscheidungen `S-03-N`; Planungsdokument als erster Commit, Push und Draft-PR nach Freigabe. `letsencrypt/` nur aus Pebble, ohne echte Let’s-Encrypt-Chains | AGENTS.md: keine Zertifikate von echten Systemen |
| S-03-2 | **Entscheidet R3, ändert E3 und E4:** eigener Parser für Zertifikate und CSRs auf dem DER-Leser aus S2, statt `asn1js` und `@peculiar/x509`. Stufe 1 ist der DER-Baum mit Byte-Positionen, Stufe 2 der typisierte Parser; eine kaputte Erweiterung lässt das übrige Objekt lesbar. S4 prüft Signaturen direkt mit WebCrypto. Korrektheit sichert der Abgleich mit OpenSSL (S-03-9) | Positionen und String-Typen liegen schon vor; tolerant bei kaputten Teilen; keine Laufzeit-Abhängigkeit für das Parsen, kleines Bundle; `@peculiar/x509` bricht bei manchen kaputten Strukturen ganz ab und braucht `reflect-metadata` und `tsyringe` |
| S-03-3 | **Zu E9:** Fehlt einem unverschlüsselten Key der Public Key (SEC1 oder PKCS#8 ohne `publicKey`, Ed25519 in PKCS#8 v1), leitet S3 ihn mit `@noble/curves` 2.4.0 im Worker ab. Neuer Wert `publicKeySource: 'derived'`; jeder unverschlüsselte Key hat damit die ID `key:<SPKI-Hash>`. Der Key-Tresor baut daraus ein PKCS#8 mit Public Key, das auch WebKit auf macOS importiert (R1). Verschlüsselte Keys behalten `key:<InputId>-<n>` | stabile Key-IDs für den Abgleich in S4; WebKit importiert EC-Keys ohne Public Key nicht |
| S-03-4 | Keys werden schon in S3 im Worker als nicht extrahierbare `CryptoKey` importiert (RSA PKCS#1 v1.5, ECDSA, Ed25519, jeweils zum Signieren). Ein Fehlschlag steht am Objekt (`importable: false`, sichtbar in den Details), ohne Befundcode | Import in drei Browsern früh belegt; S4 braucht ihn für die Signatur-Probe |
| S-03-5 | Laufzeit-Ampel mit vier Zuständen: noch nicht gültig (Fehler), abgelaufen (Fehler), läuft in weniger als 30 Tagen ab (Warnung), gültig. Gültig heißt `notBefore ≤ t ≤ notAfter`. 30 Tage fest. `VALIDITY.*` je Zertifikat, auch für Roots, nie für CSRs. Sortierung „Laufzeit“: Fehler, Warnungen, gültig; darin nach `notAfter` | RFC 5280, 4.1.2.5; Befundkatalog |
| S-03-6 | Prüfzeitpunkt: Standard „jetzt“, neu bestimmt bei jeder Änderung des Bestands, ohne mitlaufende Uhr. „Prüfen am …“ unten im Bestand öffnet einen Dialog mit Datum und Uhrzeit in UTC (React Aria `DatePicker`) und „Jetzt“. `@internationalized/date` 3.12.4 wird direkte Abhängigkeit. Nicht gespeichert; die Befundliste zeigt „Geprüft am …“ | E11; Mockup 03 und 06; keine Persistenz (E13) |
| S-03-7 | Bestand nach Mockup 03: Kopf „Bestand“ mit Objektzahl, „Add input“ und „Clear all“. Liste „Eingaben“ mit kompakten Zeilen (Name, Zahl der Teile, Status-Symbole); aufgeklappt die Eingabekarte aus S2, Fragmentzeilen jetzt mit Objektnamen wie in Mockup 02. Liste „Objekte“ mit allen Objekten, sortierbar nach Laufzeit oder Name; die Auswahl füllt die Details | beide Mockups vereint; Herkunft bleibt nachvollziehbar |
| S-03-8 | Erste Aufgabe: Mockups für CSR- und Key-Details in der Galerie, hell und dunkel, nach dem Muster von `CertificateDetails` und mit den Design-Skills; Zwischenabnahme durch den Projektinhaber vor dem Bau der Ansichten. Key-Details ohne geheime Werte: Format, Algorithmus, Größe oder Kurve, Public Key, `publicKeySource`, Importierbarkeit, Fundstellen | Gestaltungsreferenz E18; kein Key-Material in der Oberfläche |
| S-03-9 | Der Generator schreibt je Zertifikat die Werte aus `openssl x509` als Erwartung in `expect.certificates` (je Alias): SHA-1, SHA-256, Seriennummer, Subject, Issuer, SANs, `notBefore`, `notAfter`; auch für die bestehenden Fälle in `formats/` und `vault/`. Lokales OpenSSL, Version in `crossCheck`. Der Korpus-Test vergleicht | Abnahmekriterium „stimmt mit `openssl x509 -text` überein“ für den ganzen Korpus |
| S-03-10 | OID-Verzeichnis in `packages/core/src/oid/`: Namen englisch (Fachbegriffe), Erklärungen DE/EN in eigenen Textdateien wie bei den Befunden. Umfang: Algorithmen des MVP (RSA PKCS#1 v1.5 und PSS, ECDSA P-256/384/521, Ed25519), Erweiterungen aus RFC 5280 und SCT-Liste, EKUs, Namensattribute (CN, O, OU, C, L, ST, E, serialNumber, DC …), anyPolicy. Unbekannte OIDs als Zahlenfolge mit „unbekannt“. Fremde Algorithmen (Ed448, Brainpool, DSA, ML-DSA) mit Namen, markiert „im MVP nicht prüfbar“ | E7, E10 |
| S-03-11 | Ist das DER gültig, die Struktur aber kein Zertifikat oder CSR: `INPUT.UNREADABLE` mit neuem Grund `structure-invalid`; das Objekt bleibt mit `parseError` im Bestand. Eine unlesbare Erweiterung: `INPUT.EXTENSION_UNREADABLE` (Warnung) mit `oid` und `reason`; alles andere wird gelesen. `UnparsedObject` fällt weg | E3: nie stilles Verwerfen; „Erweiterung unlesbar, Rest lesbar“ |
| S-03-12 | Kein Aufteilen des Bundles in S3; die Größe steht im Ergebnis | eigener Parser, nur `@noble/curves` kommt dazu |
| S-03-13 | Typisiert: AKI, SKI, Key Usage, EKU, SAN, IAN, Subject Directory Attributes, Certificate Policies, Policy Mappings, Policy Constraints, Inhibit anyPolicy, Basic Constraints, Name Constraints, CRL Distribution Points, Freshest CRL, AIA, SIA, SCT-Liste (Anzahl, Log-ID, Zeit je SCT), Precertificate Poison (Markierung). Andere Erweiterungen mit OID-Namen und Hex-Wert. Unbekannte kritische Erweiterungen werden in den Details markiert, ohne Befund | RFC 5280, 4.2; Befunde zur Pfadvalidierung erst in v1 |
| S-03-14 | Der DER-Leser bleibt streng: BER, unbestimmte Längen, nicht minimale Kodierung ergeben `INPUT.UNREADABLE` (`der-invalid`). In DER Gültiges, das gegen RFC 5280 verstößt (negative oder über 20 Bytes lange Seriennummer, leeres Subject, Version 1 mit Erweiterungen), wird gelesen und gezeigt, ohne Befund. UTCTime mit der Jahresregel aus RFC 5280 (ab 50 → 19xx), GeneralizedTime; Anzeige in UTC | Best-Practice-Regeln kommen in v1 |
| S-03-15 | Namen: Details zeigen die RDNs vom Spezifischsten an (CN, O, …, C, Reihenfolge nach RFC 4514) mit Kurzname, Wert und String-Typ; mehrwertige RDNs mit „+“. S3 füllt `display` (RFC 4514) und `rdns`; `normalized` kommt in S4 | Mockup 04; R2 entscheidet S4 |
| S-03-16 | Name in der Objektliste: CN des Subjects, sonst erster SAN, sonst ganzes Subject, sonst „(leeres Subject)“; Key z. B. „RSA 2048, private key“. Vorläufige Typangabe statt Rolle: „CA certificate“ bei `cA=true`, „self-signed CA“ zusätzlich bei selbst ausgestellt, sonst „Certificate“; dazu der Laufzeittext („expires in 12 days“) | echte Rollen braucht die Analyse in S4 |
| S-03-17 | Zertifikats-Details nach Mockup 04: Kopf mit Rollen-Symbol, Name, „Issued by …“ und Laufzeit-Abzeichen (Signatur-Abzeichen ab S4); Laufzeit mit Balken; Subject, SANs, Issuer; Public Key (Algorithmus, Größe oder Kurve, Key-ID); Erweiterungen mit Erklärung, aufklappbar; Fingerprints und Seriennummer kopierbar; „Gefunden in“ mit allen Fundstellen. Klick auf eine Fragmentzeile oder den Bezug eines Befunds wählt das Objekt; Befunde zum gewählten Objekt werden hervorgehoben | Mockup 03, 04, 06 |
| S-03-18 | `algorithms/`: je Algorithmus des MVP (RSA 2048/3072/4096 mit PKCS#1 v1.5 und PSS, ECDSA P-256/384/521, Ed25519) Root → Intermediate → Leaf, CSR und Key in jedem passenden Format (PKCS#1, PKCS#8, SEC1); Keys ohne Public Key (SEC1 ohne `publicKey`, Ed25519 in PKCS#8 v1); fremde Algorithmen (Ed448, Brainpool P-256r1, DSA); RSA-PSS mit Parametern im SPKI (`id-RSASSA-PSS`). TS-Generator, für das, was WebCrypto nicht kann, lokales OpenSSL | alle Algorithmen und Key-Formate des MVP; Anzeige „nicht prüfbar“ |
| S-03-19 | `broken/` beginnt: `EXTENSION_UNREADABLE` (kaputtes SAN), `structure-invalid`, `VALIDITY.EXPIRED`, `NOT_YET_VALID`, `EXPIRES_SOON` über den Prüfzeitpunkt des Falls. `formats/names-*`: BMPString, TeletexString, PrintableString und UTF8String gemischt; Steuer- und Bidi-Zeichen; mehrwertige RDNs; leeres Subject mit SAN; sehr lange Namen | jeder Code hat einen Fall; fremde Strings sicher zeigen |
| S-03-20 | Die Erkennung liest Base64 hinter `Certificate:` in Textzeilen (`ipa cert-show`) als Fragment, Fundstelle als Zeile. `idm/` synthetisch aus einer eigenen Test-CA im Format von `ipa cert-show` und certmonger | echte IdM-Beispiele gibt es nicht (U6) |
| S-03-21 | Let’s Encrypt: Docker Compose mit `letsencrypt/pebble`, `pebble-challtestsrv` und `certbot/certbot`, per Digest gepinnt; certbot `standalone` über http-01, je ein RSA- und ECDSA-Zertifikat im certbot-Layout (`cert.pem`, `chain.pem`, `fullchain.pem`, `privkey.pem`, ohne Symlinks). Committet, die CI erzeugt nicht neu. `pnpm --filter @pki-inspector/corpus-gen letsencrypt` | echtes certbot-Layout ohne echte Systeme |
| S-03-22 | Abnahme ergänzt um: Keys aller drei Algorithmen in drei Browsern importierbar; Prüfzeitpunkt ändern schaltet die Ampel; Screenshot-Baselines für Bestand, Zertifikats-, CSR- und Key-Details hell und dunkel; axe ohne Verstöße. Mockup 03 und 04 gelten danach als umgesetzt bis auf Signatur, Rollen und Chain | S-03-4, S-03-6, S-03-8 |
| S-03-23 | Parameter der neuen Befunde siehe Tabelle unten; Texte DE/EN schreibt die Umsetzung und legt sie im PR zur Durchsicht vor | wie S-02-16 |
| S-03-24 | CSR-Details: Subject, Public Key, Signaturalgorithmus (Prüfung in S4), angeforderte Erweiterungen typisiert wie beim Zertifikat, übrige Attribute mit OID-Namen; `challengePassword` nur als „vorhanden“. Ein unlesbares Attribut steht als Hinweis in den Details, ohne Befund | Datenmodell 2.2; kein Geheimnis in der Oberfläche |
| S-03-25 | Reihenfolge: Mockups CSR und Key mit Zwischenabnahme; Parser und OID-Verzeichnis; Key-Ableitung und Import; Korpus-Generatoren und Abgleich mit OpenSSL; Oberfläche; Tests, Baselines, Doku; Endabnahme | Gestaltung vor dem Bau der Ansichten |

### Parameter der Befunde

| Code | Bezug | Parameter |
| --- | --- | --- |
| `VALIDITY.EXPIRED` | Zertifikat | `notAfter` (ISO 8601), `days` (seit Ablauf, ganze Tage) |
| `VALIDITY.NOT_YET_VALID` | Zertifikat | `notBefore`, `days` (bis Beginn) |
| `VALIDITY.EXPIRES_SOON` | Zertifikat | `notAfter`, `days` (verbleibend), `threshold` (30) |
| `INPUT.EXTENSION_UNREADABLE` | Zertifikat oder CSR | `oid`, `reason` (`der-invalid`, `structure-invalid`) |
| `INPUT.UNREADABLE` | Fragment | zusätzlicher Grund `structure-invalid` |

### Versionen

| Paket | Version | Lizenz | Ort |
| --- | --- | --- | --- |
| `@noble/curves` | 2.4.0 | MIT | `packages/core`, Laufzeit (Worker) |
| `@internationalized/date` | 3.12.4 | Apache-2.0 | `apps/web`, Laufzeit |
| `letsencrypt/pebble`, `letsencrypt/pebble-challtestsrv`, `certbot/certbot` | aktuelle Tags, per Digest gepinnt | MPL-2.0, Apache-2.0 | `tools/corpus-gen/letsencrypt/` |

## Aufgaben

1. **Planungsdokument** als erster Commit; Statustabelle; Architektur (E3, E4,
   2.2, Abschnitt 5), R3 und Testkorpus angepasst.
2. **Mockups CSR und Key** in der Galerie, hell und dunkel; Baselines;
   **Zwischenabnahme** (S-03-8).
3. **Parser:** DER-Baum mit Positionen; Zertifikat (TBS, Namen mit String-Typen,
   Zeiten, SPKI, Erweiterungen nach S-03-13), CSR (Attribute, angeforderte
   Erweiterungen); Fingerprints, Seriennummer; Fehler nach S-03-11; Unit-Tests
   mit kaputten Teilen.
4. **OID-Verzeichnis** mit Namen und Erklärungen DE/EN (S-03-10).
5. **Keys:** Felder lesen, Public Key ableiten (S-03-3), PKCS#8 bauen, Import
   im Worker (S-03-4); Test, dass kein Snapshot Key-Bytes enthält, auch nicht
   abgeleitete Werte außer dem Public Key.
6. **Laufzeit und Prüfzeitpunkt** im Kern: Ampel, `VALIDITY.*` (S-03-5).
7. **Erkennung** für `ipa cert-show` (S-03-20).
8. **Korpus:** Schema `expect.certificates`; Generatoren für `algorithms/`,
   `broken/`, `formats/names-*`, `idm/`; Docker-Setup für Pebble und certbot;
   Abgleich mit OpenSSL für alle Fälle; alle Fälle grün; Abdeckung
   `packages/core` ≥ 90 %.
9. **Oberfläche:** Bestand nach S-03-7, Objektliste mit Ampel und Sortierung,
   Details für Zertifikat, CSR und Key, Prüfzeitpunkt-Dialog, Auswahl über
   Fragmentzeilen und Befunde; Texte DE/EN.
10. **Tests der Oberfläche:** Komponententests, E2E in drei Browsern,
    Screenshot-Baselines, axe.
11. **Doku** nach der Tabelle „Doku-Update-Pflicht“.
12. **Abnahme** durch den Projektinhaber; „Ergebnis“ in diesem Dokument.

## Tests und Korpus

- **Korpus `algorithms/`, `broken/`, `formats/names-*`, `idm/`, `letsencrypt/`**
  nach S-03-18 bis S-03-21, jeweils mit vollständigen Erwartungen.
- **Abgleich mit OpenSSL** für jedes Zertifikat im Korpus (S-03-9).
- **Unit (Node):** Parser je Struktur und je Erweiterung, auch abgeschnitten
  und mit falschen Tags; Zeiten; Namen mit allen String-Typen; Ableitung des
  Public Keys je Kurve gegen die Werte von OpenSSL; Ampel an den Grenzen
  (`t = notAfter`, `t = notAfter + 1 ms`, 30 Tage); Katalog-Abdeckung für die
  vier neuen Codes; kein Key im Snapshot.
- **Komponenten (Browser-Modus):** Objektliste mit Sortierung und Auswahl,
  Details je Objekttyp, Prüfzeitpunkt-Dialog, fremde Strings in Namen.
- **E2E (drei Browser):** siehe Abnahme.
- **Screenshot-Tests:** Bestand, Details für Zertifikat, CSR und Key, Dialog des
  Prüfzeitpunkts, hell und dunkel.

## Im Sprint zu prüfen

| Prüfung | Ausweg, falls nein |
| --- | --- |
| Importieren alle drei Browser das ergänzte PKCS#8 eines EC-Keys ohne ursprünglichen Public Key? | Import nur, wo er gelingt; `importable: false` mit Grund (S-03-4) |
| Liefert `openssl x509` alle Werte aus S-03-9 maschinenlesbar, auch für Ed448, Brainpool und kaputte SANs? | Felder, die OpenSSL nicht liest, entfallen im Abgleich für diesen Fall; die Ausnahme steht in `case.json` |
| Läuft Pebble mit certbot `standalone` im Compose-Netz ohne offene Ports nach außen? | DNS-01 über `pebble-challtestsrv` |
| Passt der React-Aria-`DatePicker` ohne Inline-Styles in die CSP? | Hash nach E14 mit E2E-Test, sonst getrennte Felder für Datum und Uhrzeit |

## Doku-Update-Pflicht

| Datei | Änderung | Wann |
| --- | --- | --- |
| `docs/sprints/README.md` | Stand von S3 | jetzt und nach der Umsetzung |
| `docs/architektur/README.md` | E3, E4, 2.2 und Abschnitt 5: eigener Parser statt `asn1js` und `@peculiar/x509`; E9: Ableitung in S3 | mit diesem Planungsdokument |
| `docs/architektur/offene-punkte.md` | R3 entschieden | mit diesem Planungsdokument |
| `docs/architektur/testkorpus.md` | `letsencrypt/` ohne echte Chains | mit diesem Planungsdokument |
| `docs/architektur/testkorpus.md` | `expect.certificates`, neue Ordner und Generatoren | Umsetzung |
| `docs/architektur/datenmodell.md` | `UnparsedObject` entfällt, `parseError`, `publicKeySource: 'derived'`, `importable`, Erweiterungen als Union | Umsetzung |
| `docs/architektur/befundkatalog.md` | Parameter der neuen Codes, Grund `structure-invalid` | Umsetzung |
| `docs/design/README.md` | neue Mockups CSR und Key; Stand von Mockup 03 und 04 | Umsetzung |
| `corpus/README.md` | neue Ordner, Generatoren, Pebble (englisch) | Umsetzung |
| `.github/secret_scanning.yml` | `corpus/algorithms/**`, `corpus/broken/**`, `corpus/idm/**`, `corpus/letsencrypt/**` | Umsetzung |
| dieses Dokument | Abschnitt „Ergebnis“ | nach der Umsetzung |

## Abnahme

- [x] Für alle Korpus-Zertifikate stimmen Fingerprints, Seriennummer, Subject, Issuer, SANs und Laufzeit mit `openssl x509 -text` überein.
- [x] Alle Algorithmen des MVP und alle drei Key-Formate werden gelesen; fehlende Public Keys werden abgeleitet.
- [x] Keys aller drei Algorithmen sind in Chromium, Firefox und WebKit importierbar.
- [x] Steuer- und Bidi-Zeichen in Namen werden sichtbar gemacht, nicht ausgeführt.
- [x] Katalog-Abdeckung grün für die vier neuen Codes; Abdeckung `packages/core` ≥ 90 %.
- [x] E2E: Zertifikat ablegen → Details in beiden Sprachen, Ampel passend zum Prüfzeitpunkt; anderer Prüfzeitpunkt schaltet die Ampel; keine CSP-Verstöße, keine Anfragen nach dem Laden.
- [x] Screenshot-Baselines für Bestand, Zertifikats-, CSR- und Key-Details und den Prüfzeitpunkt, hell und dunkel; axe ohne Verstöße.
- [x] Zwischenabnahme der Mockups für CSR und Key (07.12.2026).
- [ ] Endabnahme durch den Projektinhaber.

## Ergebnis

Umgesetzt am 07.12.2026 auf `sprint/03-parser`, PR #9. Zwischenabnahme der
Mockups 10 (CSR) und 11 (Key) am 07.12.2026 bestanden. Lokal grün: Lint, Typen,
Lint-Probe, 167 Kern- und Korpustests (Abdeckung `packages/core` 94 % der
Zeilen), 155 Web- und Komponententests, E2E in drei Browsern (bis auf die
bekannte R1-Ausnahme von WebKit auf macOS, die nur den rohen WebCrypto-Import
prüft), 56 Screenshot-Tests. Der Korpus hat 74 Fälle, 24 davon neu in diesem
Sprint; jedes Zertifikat darin stimmt mit OpenSSL überein. Offen ist die
Endabnahme.

### Ergebnisse der Prüfungen

| Prüfung | Ergebnis |
| --- | --- |
| Importieren alle drei Browser das ergänzte PKCS#8 eines EC-Keys ohne ursprünglichen Public Key? | ja; ein E2E-Test importiert RSA, EC ohne Public Key und Ed25519 in Chromium, Firefox und WebKit. Damit ist R1 für die App gelöst |
| Liefert `openssl x509` alle Werte aus S-03-9 maschinenlesbar? | ja, auch für Ed448, Brainpool und DSA. Für ein kaputtes SAN gibt OpenSSL Unsinn aus; die SANs entfallen dann im Vergleich. In OpenSSL 4.1.1 verändert `-ext` den Fingerprint im selben Aufruf, deshalb ein eigener Aufruf |
| Läuft Pebble mit certbot `standalone` ohne offene Ports nach außen? | ja; mit `PEBBLE_VA_ALWAYS_VALID` braucht es auch keinen `pebble-challtestsrv` |
| Passt der React-Aria-`DatePicker` in die CSP? | nicht nötig: Kalender und Uhrzeitfeld stehen direkt im Dialog, ohne Popover. Keine CSP-Verstöße (E2E) |

### Abweichungen vom Plan

- **Prüfzeitpunkt:** `Calendar` und `TimeField` im Dialog statt `DatePicker`
  mit Popover (S-03-6). Der Dialog-Baustein bekam dafür `primary`: Schließen
  wird zu „Abbrechen“, die Hauptaktion steht am Ende.
- **Let’s Encrypt ohne `pebble-challtestsrv`** (S-03-21), siehe oben. Pebble
  bestimmt die Laufzeit; einmal bekam ein ECDSA-Zertifikat nur 6 Tage. Daraus
  wurde der offene Punkt U13 (Schwelle „läuft bald ab“ bei Kurzzeit-Zertifikaten).
- **Namen wie OpenSSL:** Die Werte eines mehrwertigen RDN stehen umgekehrt, und
  `emailAddress` heißt so statt `E`, damit die Anzeige mit
  `openssl x509 -nameopt RFC2253` übereinstimmt. `NameInfo.normalized` fällt bis
  S4 weg (R2), statt einen ungenauen Wert vorzuhalten.
- **Erkennung:** Neben `Certificate:` liest sie auch `Certificate chain:` in
  `ipa cert-show`; neuer Behälter `ipa`, neue Fundstelle `text-line`.
- **Grenzregel:** `tools` dürfen die öffentliche API des Kerns nutzen; das
  Werkzeug `crosscheck` liest das DER über die Erkennung.
- **Testschlüssel:** `corpus/keys` hat drei neue Schlüssel (Ed448,
  brainpoolP256r1, DSA). Die Salzlänge des `id-RSASSA-PSS`-Keys bleibt beim
  Standard, weil die Node-Typen sie nur als Text annehmen.
- **Bestand:** Kommen mehrere Eingaben auf einmal, bleiben ihre Zeilen zu; eine
  einzelne neue Eingabe öffnet sich. Das Einfügefeld steht unten.
- **Bundle:** Das Haupt-Bundle wuchs von 546 KB auf 808 KB (unkomprimiert),
  vor allem durch die Texte aller Sprachen, die React Aria für Kalender,
  Datumsfeld und Disclosure mitbringt. Parser und `@noble/curves` liegen nur im
  Worker (114 KB). Kein Aufteilen in S3 (S-03-12).

### Unterwegs behobene Fehler

- Der Kalender war in der deutschen Oberfläche englisch und begann am Sonntag;
  die App gibt React Aria ihre Sprache jetzt über `I18nProvider` weiter.
- Firefox beendet Transitions auf versteckten Elementen nie; die Fragmentzeilen
  einer zugeklappten Eingabe hielten so das Warten auf Animationen auf. Die
  Zeilen haben keine Transition mehr.
- Die Testhilfe, die den Prüfzeitpunkt für Screenshots setzt, las anfangs die
  Überschrift des Kalenders falsch („Date, December 2026“ für Screenreader) und
  blätterte zehn Jahre zurück; die Bilder zeigten das, bevor sie committet wurden.

### Offen

- Endabnahme durch den Projektinhaber; Durchsicht der Befundtexte DE/EN.
- U13: Schwelle „läuft bald ab“ bei Kurzzeit-Zertifikaten, in der Planung von S4.
- Bundle: Die Sprachtexte von React Aria ließen sich mit
  `@react-aria/optimize-locales-plugin` auf Deutsch und Englisch begrenzen;
  Entscheidung in der Planung von S4.
- Rollen, Signaturen, Chain: S4 und S5.
