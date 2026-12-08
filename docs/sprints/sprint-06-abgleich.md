# Sprint 06: Abgleich und MVP-Abnahme

Stand: 08.12.2026 · abgeschlossen; MVP abgenommen mit `0.2.1`, `0.1.0` nicht einzeln veröffentlicht

## Ziel

Nach diesem Sprint lassen sich CSR, Zertifikat und Private Key abgleichen (U3,
U7 der Anforderungen): gleicher Public Key, Subject, SANs und beantragte
Erweiterungen, als Tabelle nach Mockup 07 und mit den sieben `MATCH.*`-Befunden.
Das MVP ist abgenommen, auch mit echten Vault-Ausgaben des Projektinhabers, und
erscheint als erstes versioniertes Image `0.1.0`.

## Scope

| Im Sprint | Nicht im Sprint |
| --- | --- |
| Abgleich CSR ↔ Zertifikat, Key ↔ Zertifikat und Key ↔ CSR; Zuordnung automatisch und von Hand (entscheidet U5) | allgemeine Diff-Ansicht (v1) |
| Key-Abgleich strukturell über den Public Key, ohne Signatur-Probe (S-06-3) | Export von Keys (W5, v1) |
| die sieben `MATCH.*`-Codes mit Texten DE/EN | Pfadvalidierung nach RFC 5280 (v1) |
| Tabs „Details | Comparison“, Abgleichstabelle, breite Anordnung nach Mockup 07; „Compare with …“; Kasten „compared · key differs“ in der Chain | |
| neue Korpusfälle für den Abgleich; Erwartungen der bestehenden Fälle nachgezogen; Nachweis „keine Key-Bytes“ | |
| Abnahme mit echten Vault-Ausgaben in `corpus/local/` | |
| Hinweis „Get a server's chain with OpenSSL“ am Einfügefeld mit Befehl zum Kopieren (S-06-17) | Abruf von Zertifikaten über eine URL (U14, verworfen); STARTTLS im Hinweis |
| englische README für Betrieb und Bedienung; Version `0.1.0`; Tag und Image nach Freigabe | |

**Befunde:** `MATCH.CSR_KEY_DIFFERS`, `MATCH.SAN_MISSING`, `MATCH.SAN_ADDED`,
`MATCH.SUBJECT_CHANGED`, `MATCH.EXTENSION_CHANGED`, `MATCH.KEY_UNMATCHED`,
`MATCH.KEY_CHECK_UNAVAILABLE`. Danach sind alle 34 Codes des Katalogs
umgesetzt.

**Gestaltungsreferenz:** Mockup [07 CSR-Abgleich](../design/mockups/07-comparison-light.png)
und der [Referenzbildschirm in 900 px](../design/mockups/reference-narrow-light.png)
(„Matches the private key in …“); Bausteine `Tabs` und `Table`, Anordnung
`wideDetails` aus dem Bausatz.

## Vorab geprüft

- **Architektur und Sprint-Schnitt** gelten. E9 sieht eine Signatur-Probe als
  letzte Prüfung vor; seit S3 hat aber jeder importierbare Key einen Public Key
  (aus der Struktur oder abgeleitet). Entschieden in S-06-3.
- **Offene Punkte:** U5 ist fällig und wird hier entschieden (S-06-2). W5, W7,
  W8, U2 und U11 sind vor v1 fällig.
- **Datenmodell:** `Comparison` steht im Datenmodell und im Snapshot, die
  Engine liefert eine leere Liste. `same-key`-Kanten baut der Kern seit S4,
  die Chain zeigt sie seit S5 als Kasten.
- **Befundkatalog:** zählt 34 Codes, davon 27 umgesetzt; es fehlen die
  sieben `MATCH.*`-Codes.
- **Korpus:** die CSR-Fälle aus V5 (CSR, Zertifikat und Key je RSA, EC,
  Ed25519) und V8; verschlüsselte Keys in `formats/`. `corpus/local/` gibt es
  auf dem Rechner des Projektinhabers noch nicht.
- **Auslieferung:** Die CI veröffentlicht ein Image in `ghcr.io`, sobald ein
  Tag `v*.*.*` gepusht wird (Tags `0.1.0`, `0.1`, `latest`). Ein Tag gibt es
  noch nicht; alle `package.json` stehen auf `0.0.0`.
- **README:** steht noch auf „sprint 1“.
- **Abhängigkeiten:** keine neuen.

## Entscheidungen

| # | Entscheidung | Begründung |
| --- | --- | --- |
| S-06-1 | Scope wie oben in einem Sprint. Branch `sprint/06-abgleich`, Dokument `sprint-06-abgleich.md`, Entscheidungen `S-06-N`; Planungsdokument als erster Commit, Push und Draft-PR nach Freigabe | wie bisher |
| S-06-2 | **Entscheidet U5:** Ein Abgleich entsteht (a) automatisch bei gleichem Public Key (CSR ↔ Zertifikat, Key ↔ Zertifikat, Key ↔ CSR); (b) automatisch auch bei verschiedenen Keys, wenn im Bestand genau ein CSR und genau ein Leaf ohne Partner liegen, dann mit `MATCH.CSR_KEY_DIFFERS`; (c) von Hand: Hat ein CSR keinen Partner, bietet sein Tab „Comparison“ „Compare with …“ mit den Leafs im Bestand an. Die Wahl geht als Nachricht an den Worker und gilt, bis eines der beiden Objekte entfernt wird | (b) macht den Code im Korpus prüfbar; (c) deckt den Fall „falscher CSR eingereicht“ ab; Befunde kommen weiter nur aus dem Kern |
| S-06-3 | **Zu E9:** Key-Abgleich nur strukturell über den SHA-256 des SPKI; keine Signatur-Probe. Wo der Public Key fehlt (verschlüsselt, Kurve ohne Ableitung), gilt `MATCH.KEY_CHECK_UNAVAILABLE`. `method` entfällt im Datenmodell | wo der Public Key fehlt, kann WebCrypto den Key auch nicht importieren; die Probe brächte nichts |
| S-06-4 | Verglichen werden die Erweiterungen, die der CSR beantragt (übernommen, verändert, fehlend); „ergänzt“ nur bei Key Usage, Extended Key Usage und Basic Constraints. SANs getrennt nach Typ und Wert, DNS ohne Groß- und Kleinschreibung, IPs in Normalform. Subject über die Vergleichsform aus S-04-3 | CAs fügen AKI, SKI, AIA, CRL-Verteilpunkte, SCTs und Policies immer hinzu; das wäre Rauschen |
| S-06-5 | Tabs „Details | Comparison“ bei CSRs, Zertifikaten und Keys mit Abgleich. Ist „Comparison“ aktiv, nutzt die Arbeitsfläche die breite Anordnung aus Mockup 07. Der Key zeigt in seinen Details „Matches <Zertifikat> in <Eingabe>“ | Mockup 07 und Referenzbildschirm |
| S-06-6 | Tabelle mit Feld, CSR, Zertifikat, Ergebnis: Public key („Same key“, „Key differs“); Subject („Same“ oder „OU removed by the CA“, „O added“ …); SAN (Listen, je fehlendem Namen „… missing“, ergänzte „… added“); je beantragte Erweiterung eine Zeile; ergänzte Key Usage, Extended Key Usage, Basic Constraints mit „added“. Die CSR-Signatur bleibt Abzeichen in den Details | Mockup 07 |
| S-06-7 | Mehrere Partner: ein Umschalter oben im Tab wählt das Paar. Ein Key zeigt eine Liste der Objekte mit gleichem Key, je mit Link. Hat ein Zertifikat oder CSR einen passenden Key, steht über der Tabelle „Private key: matches the key in <Eingabe>“ | eine Tabelle zeigt immer genau ein Paar |
| S-06-8 | Bezug der Befunde: Kante CSR → Zertifikat; beim Key der Key. `MATCH.SAN_MISSING` je fehlendem Namen (`type`, `value`); `MATCH.SAN_ADDED` je Paar (`names`); `MATCH.SUBJECT_CHANGED` je Paar (`removed`, `added`); `MATCH.EXTENSION_CHANGED` je Erweiterung (`oid`, `status`); `MATCH.CSR_KEY_DIFFERS` je Paar; `MATCH.KEY_UNMATCHED` und `MATCH.KEY_CHECK_UNAVAILABLE` (`reason`: `encrypted`, `no-public-key`) je Key. Schweregrade wie im Befundkatalog | ein fehlender SAN ist je Name ein Problem; Vault ergänzt fast immer den CN als SAN, das soll nicht n-mal erscheinen |
| S-06-9 | Chain: Ein Paar mit verschiedenen Keys (S-06-2 b, c) bekommt am Zertifikat einen roten Kasten „compared · key differs“ mit dem CSR; gleicher Key bleibt der Kasten „same key“ aus S5. Keine weiteren Kanten | erfüllt „Abgleichskanten im Graph“ im Rückgrat (E19) |
| S-06-10 | Neue Fälle in `tools/corpus-gen/src/analysis.ts` mit OpenSSL-Gegenprobe: `broken/csr-mismatch` (Mockup 07: SAN fehlt, OU entfernt, Client Auth ergänzt; mit Key), `broken/csr-key-differs` (genau ein CSR, genau ein Leaf, verschiedene Keys), `broken/key-unmatched` (Key ohne Zertifikat neben einer Chain). Bestehende Fälle bekommen die neuen Befunde; jeder wird einzeln auf Plausibilität geprüft | Katalog-Abdeckung für alle 34 Codes |
| S-06-11 | Nachweis „keine Key-Bytes“: Kerntest über jeden Korpusfall mit Private Key (der serialisierte Snapshot enthält weder die geheimen Werte in Hex, Base64 oder PEM noch das DER des Keys); E2E-Test, dass der DOM nach dem Laden aller Key-Fälle diese Zeichenfolgen nicht enthält. Einen Export gibt es im MVP nicht | MVP-Abnahme |
| S-06-12 | Tab beim Wählen: „Comparison“ bei einem CSR mit Abgleich, sonst „Details“; der Tab bleibt stehen, solange Objekte derselben Art gewählt werden | beim CSR geht es um den Abgleich (Mockup 07) |
| S-06-13 | Abnahme mit echten Vault-Ausgaben: Der Projektinhaber legt sie vor der Endabnahme in `corpus/local/` ab (von Git ignoriert). Der lokale Korpus-Test prüft die Mindesterwartung (lesbar, jedes Zertifikat auf einem Pfad); berichtet werden nur Ergebnisse (Zahl der Dateien, Befundcodes, Abweichungen), keine Inhalte. Abweichungen werden vor dem Sprintende behoben | U6; echte Daten bleiben auf dem Rechner |
| S-06-14 | Version `0.1.0` in allen `package.json` und im „Über“-Dialog. Den Tag `v0.1.0` auf `main` setzt Claude erst nach der Endabnahme und einer ausdrücklichen Freigabe, weil er das Image veröffentlicht. Die README nennt `:0.1.0`. **Nachtrag (08.12.2026, Entscheidung des Projektinhabers):** Der Tag `v0.1.0` und das Image `0.1.0` entfallen. Das MVP steckt in `0.2.0` und `0.2.1` und wurde mit `0.2.1` abgenommen; ein Tag auf den S6-Stand hätte über `publish` auch `latest` auf diese ältere Fassung ohne die Härtung aus S8 gesetzt | „v1“ und „v2“ sind Phasen der Roadmap; `1.0.0` würde verwechselt |
| S-06-15 | README (englisch) für Betreiber und Nutzer: was die App kann; Datenschutz und Sicherheit (nichts verlässt den Browser, CSP, Keys bleiben im Worker); Betrieb (`docker run --read-only`, TLS davor, Image-Tags, Security-Header, andere Webserver, Updates); Bedienung (Eingabe, Auswahl, Tastatur, Prüfzeitpunkt); Grenzen des MVP; Entwicklung. Ohne Abschnitt „Status“ | Abnahme „Betrieb im README beschrieben“ |
| S-06-16 | Keine Zwischenabnahme; neue Zustände („Compare with …“, „Key differs“, OpenSSL-Hinweis) als Screenshots im PR | Mockup 07 gibt die Tabelle vor |
| S-06-17 | **Ergänzt U14:** Unter dem Einfügefeld (erster Start und Bestand) steht der Link „Get a server's chain with OpenSSL“; er klappt einen Bereich auf, standardmäßig zu. Darin Felder „Host“ und „Port“ (Vorgabe 443), der fertige Befehl in Mono mit Kopieren-Schaltfläche (`openssl s_client -connect <host>:<port> -servername <host> -showcerts </dev/null`), ein Umschalter „macOS / Linux \| Windows“ (Windows: `echo \| openssl s_client …` ohne `</dev/null`) und der Satz, dass die ganze Ausgabe eingefügt werden kann und die App selbst keine Verbindung aufbaut. Ohne Eingabe steht `example.com` im Befehl | die Erkennung liest die Ausgabe von `s_client -showcerts` seit S2; der Weg dahin soll sichtbar sein, ohne die Leitprinzipien zu ändern |
| S-06-18 | Das Host-Feld nimmt nur Hostnamen (Buchstaben, Ziffern, Punkt, Bindestrich), IPv4 und IPv6 in eckigen Klammern; der Port nur 1 bis 65535. Andere Eingaben zeigen einen Fehler, der Befehl behält den letzten gültigen Wert oder `example.com`. STARTTLS bleibt draußen; die README nennt `-starttls smtp` als Beispiel | der Befehl landet in einer Shell; Shell-Zeichen im Host dürfen nie hineingeraten |
| S-06-19 | Reihenfolge: Planungsdokument mit U5, E9, Datenmodell und Befundkatalog; Kern (Abgleiche, Regeln, Texte, Nachricht für die Zuordnung von Hand); Korpus und Key-Byte-Test; Oberfläche; Tests (Komponenten, E2E in drei Browsern, Baselines, axe); README und Version; Doku; lokaler Test mit echten Ausgaben; Endabnahme; Tag nach Freigabe | |

### Parameter der Befunde

| Code | Bezug | Parameter |
| --- | --- | --- |
| `MATCH.CSR_KEY_DIFFERS` | Kante CSR → Zertifikat | `csrKey`, `certificateKey` (Algorithmus und Größe) |
| `MATCH.SAN_MISSING` | Kante CSR → Zertifikat | `type`, `value` |
| `MATCH.SAN_ADDED` | Kante CSR → Zertifikat | `names`: `type:value`, durch Komma getrennt |
| `MATCH.SUBJECT_CHANGED` | Kante CSR → Zertifikat | `removed`, `added`: Attribute als `OU=…`, durch Komma getrennt |
| `MATCH.EXTENSION_CHANGED` | Kante CSR → Zertifikat | `oid`, `status` (`changed`, `missing`, `added`) |
| `MATCH.KEY_UNMATCHED` | Key | – |
| `MATCH.KEY_CHECK_UNAVAILABLE` | Key | `reason` (`encrypted`, `no-public-key`) |

## Aufgaben

1. **Planungsdokument** als erster Commit; U5 entschieden, E9-Nachtrag,
   `Comparison` im Datenmodell, Befundkatalog, Statustabelle.
2. **Kern:** Abgleiche nach S-06-2 bis S-06-4; Regeln und die sieben Codes
   (S-06-8) mit Texten DE/EN; Worker-Nachricht für die Zuordnung von Hand.
3. **Korpus:** neue Fälle (S-06-10); Erwartungen der bestehenden Fälle;
   Key-Byte-Test (S-06-11); Katalog-Abdeckung für alle 34 Codes.
4. **Oberfläche:** Tabs, Tabelle, breite Anordnung (S-06-5 bis S-06-7,
   S-06-12); „Compare with …“; Kasten in der Chain (S-06-9); Hinweis mit
   OpenSSL-Befehl (S-06-17, S-06-18); Texte DE/EN.
5. **Tests der Oberfläche:** Komponententests, E2E in drei Browsern,
   Screenshot-Baselines, axe.
6. **README und Version** (S-06-14, S-06-15).
7. **Doku** nach der Tabelle „Doku-Update-Pflicht“.
8. **Lokaler Test** mit echten Ausgaben (S-06-13).
9. **Abnahme** durch den Projektinhaber; „Ergebnis“ in diesem Dokument;
   Tag `v0.1.0` nach Freigabe.

## Tests und Korpus

- **Unit (Node):** SAN-Vergleich (Groß- und Kleinschreibung, IPv4 und IPv6,
  Reihenfolge), Subject-Vergleich mit Vergleichsform, Erweiterungen
  (beantragt, verändert, fehlend, ergänzt nur KU/EKU/BC), Zuordnungsregeln
  (gleicher Key, genau ein Paar, von Hand, mehrere Partner), Keys ohne Public
  Key.
- **Korpus:** neue Fälle; alle bestehenden Fälle mit ihren neuen Befunden;
  Katalog-Abdeckung für alle 34 Codes; Key-Byte-Test über alle Fälle mit Key.
- **Komponenten (Browser-Modus):** Tabs und Standard-Tab, Tabelle mit allen
  Zeilenarten, Umschalter bei mehreren Partnern, Liste beim Key, „Compare
  with …“, Kasten in der Chain; OpenSSL-Hinweis (Befehl aus Host und Port,
  Ablehnung von Shell-Zeichen, Kopieren, Windows-Form).
- **E2E (drei Browser):** V5-Abgleich (CSR, Zertifikat, Key); Zuordnung von
  Hand mit `MATCH.CSR_KEY_DIFFERS`; DOM ohne Key-Bytes; keine CSP-Verstöße,
  keine Anfragen; axe in hell und dunkel.
- **Screenshot-Tests hell und dunkel:** Abgleichstabelle (Fall aus Mockup 07),
  „Compare with …“, „Key differs“, aufgeklappter OpenSSL-Hinweis.
- **Lokal:** `corpus/local/` mit der Mindesterwartung (S-06-13).

## Im Sprint zu prüfen

| Prüfung | Ausweg, falls nein |
| --- | --- |
| Ergänzt Vault 2.2.2 bei `sign` den CN als SAN, sodass die V5-Fälle `MATCH.SAN_ADDED` bekommen? | Erwartung nach dem tatsächlichen Verhalten; in 3.2 des Testkorpus festhalten |
| Passt die Tabelle mit vier Spalten in die breite Anordnung bei 1440 px, auch mit langen SAN-Listen? | Spalten untereinander unter 1200 px oder Umbruch je Wert |
| Hat jeder Key aus dem Korpus, außer verschlüsselten und Brainpool/Ed448 ohne Public Key, einen SPKI-Hash? | `MATCH.KEY_CHECK_UNAVAILABLE` mit `no-public-key` für die übrigen |

## Doku-Update-Pflicht

| Datei | Änderung | Wann |
| --- | --- | --- |
| `docs/sprints/README.md` | Stand von S6 | jetzt und nach der Umsetzung |
| `docs/architektur/offene-punkte.md` | U5 entschieden; Nachtrag zu U14 | mit diesem Planungsdokument |
| `docs/architektur/README.md` | E9 nachgetragen (keine Probe) | mit diesem Planungsdokument |
| `docs/architektur/datenmodell.md` | `Comparison` ohne `method`, mit Herkunft der Zuordnung | mit diesem Planungsdokument |
| `docs/architektur/befundkatalog.md` | `MATCH.CSR_KEY_DIFFERS` nach U5; Parameter der `MATCH.*`-Codes | jetzt und Umsetzung |
| `docs/architektur/README.md` | Abgleich (2.3, 2.4) nach dem Stand der Umsetzung; Größenbericht | Umsetzung |
| `docs/architektur/testkorpus.md` | neue Fälle, Key-Byte-Test, Beobachtung zu Vault `sign` | Umsetzung |
| `docs/design/README.md` | Stand von Mockup 07; „Compare with …“; Kasten „key differs“; OpenSSL-Hinweis | Umsetzung |
| `README.md`, `corpus/README.md` | Betrieb und Bedienung; neue Fälle (englisch) | Umsetzung |
| dieses Dokument | Abschnitt „Ergebnis“ | nach der Umsetzung |

## Abnahme (zugleich MVP-Abnahme)

- [x] Alle Korpusfälle grün, Katalog-Abdeckung für alle 34 Codes.
- [x] V1–V9 werden korrekt als Chain angezeigt (Korpus). Statt Ausgaben in `corpus/local/` hat der Projektinhaber am 08.12.2026 ein echtes, von Vault ausgestelltes Zertifikat geprüft, mit dem er bisher Probleme hatte; in `0.2.1` lief es einwandfrei.
- [x] Kein Snapshot und keine Ansicht enthält Bytes eines Private Keys (Kern- und E2E-Test).
- [x] Der Abgleich aus Mockup 07 zeigt Tabelle und Befunde; die Zuordnung von Hand meldet `MATCH.CSR_KEY_DIFFERS`.
- [x] `perf/` weiterhin unter 1 s; Größenbericht dokumentiert.
- [x] E2E in drei Browsern, axe ohne Verstöße, keine CSP-Verstöße, keine Anfragen.
- [x] Der OpenSSL-Hinweis erzeugt aus Host und Port einen gültigen Befehl und lässt keine Shell-Zeichen zu.
- [x] Betrieb und Bedienung im README beschrieben; Version `0.1.0` im S6-Stand `3c3cbe3`.
- [x] Endabnahme durch den Projektinhaber (08.12.2026). Das Image `0.1.0` entfällt (Nachtrag zu S-06-14); veröffentlicht sind `0.2.0` und `0.2.1`.

## Ergebnis

Umgesetzt am 07.12.2026 auf `sprint/06-abgleich`, PR #16, gemergt am
08.12.2026 (Stand `3c3cbe3`). Endabnahme am 08.12.2026 bestanden: Der
Projektinhaber hat ein echtes, von Vault ausgestelltes Zertifikat, mit dem er
bisher Probleme hatte, in `0.2.1` geprüft; es lief einwandfrei. Der Tag
`v0.1.0` entfällt (Nachtrag zu S-06-14 und S-07-2). Lokal grün: Lint, Typen, Lint-Probe, 240 Kern- und Korpustests
(Abdeckung `packages/core` 94,5 % der Zeilen; Katalog-Abdeckung für alle 34
Codes), 261 Web- und Komponententests, E2E in drei Browsern (160 Tests), 78
Screenshot-Tests. Der Korpus hat 93 Fälle, 3 davon neu; 14 bestehende Fälle
haben neue `MATCH.*`-Befunde, jeder einzeln geprüft. Das Haupt-Bundle wuchs
von 700 KB auf 730 KB (unkomprimiert).

### Ergebnisse der Prüfungen

| Prüfung | Ergebnis |
| --- | --- |
| Ergänzt Vault 2.2.2 bei `sign` den CN als SAN, sodass die V5-Fälle `MATCH.SAN_ADDED` bekommen? | ja; außerdem setzt Vault Key Usage und Extended Key Usage, die der CSR nicht beantragt hat. Die V5-Fälle erwarten `MATCH.SAN_ADDED` und zweimal `MATCH.EXTENSION_CHANGED` (Hinweise); festgehalten in 3.2 des Testkorpus |
| Passt die Tabelle mit vier Spalten in die breite Anordnung bei 1440 px, auch mit langen SAN-Listen? | ja, mit festen Spaltenanteilen (18 / 28 / 28 / 26 %) und Umbruchstellen nach Punkten; lange Ergebnisse brechen innerhalb ihrer Spalte |
| Hat jeder Key aus dem Korpus, außer verschlüsselten und Brainpool/Ed448 ohne Public Key, einen SPKI-Hash? | ja; nur die zwei verschlüsselten Keys in `formats/encrypted-keys` melden `MATCH.KEY_CHECK_UNAVAILABLE` |

### Abweichungen vom Plan

- **`MATCH.SAN_MISSING`** hat die Parameter `nameType` und `value` statt
  `type`: Die Oberfläche übersetzt `type` schon als Objekttyp.
- **Key ↔ CSR:** Der Graph hat `same-key`-Kanten nur zum Zertifikat; der
  Abgleich vergleicht Keys und CSRs direkt über den SPKI-Hash.
- **Aliase für CSRs und Keys:** `crosscheck` vergibt `csr`, `key` usw.; das
  Schema der Fälle erlaubt dafür Key-IDs.
- **`vault/v3-fields-rsa`** meldet `MATCH.KEY_UNMATCHED`: Jeder `-field`-Aufruf
  stellt neu aus, der Key gehört zu einer anderen Ausstellung. Das ist richtig
  und genau die Falle, die die App zeigen soll.
- **Ein verglichener CSR** zeigt in der Chain die Chain seines Partners mit dem
  Kasten „compared, key differs“; der Plan nannte nur den Kasten am
  Zertifikat.
- **Werte der Erweiterungen** stehen in der Tabelle wie in den Details mit OID;
  bei veränderten Listen nennt das Ergebnis je Eintrag „… added“ oder
  „… removed“.

### Unterwegs behobene Fehler

- Ein CSR ohne Partner öffnete „Comparison“; S-06-12 verlangt das nur bei
  einem CSR mit Abgleich.
- Der Befehl im OpenSSL-Hinweis brach nach Bindestrichen um („-“ /
  „servername“); er bricht jetzt nur zwischen Wörtern.
- Werte in der Tabelle brachen mitten im Wort; jetzt feste Spaltenanteile und
  Umbruch nach Punkten. Ein langes Ergebnis lief aus dem Bereich.
- Das Bild des OpenSSL-Hinweises enthielt die aktuelle Uhrzeit; sie ist jetzt
  maskiert.

### Offen

- Vor v1: W5, W7, W8, U2, U12 aus den offenen Punkten (U11 ist seit S8
  entschieden); Pfadvalidierung nach RFC 5280.
