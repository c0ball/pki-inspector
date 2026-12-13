# Offene Punkte zu den Anforderungen

Stand: 13.12.2026 · erste Entscheidungen eingetragen; Nachträge bis Sprint 10

Punkte, die in den [Anforderungen](../PKI-Inspector-Anforderungen.md) unklar
oder widersprüchlich sind, jeweils mit Vorschlag. **W** = Widerspruch,
**U** = Unklarheit, **R** = technisches Risiko. „Klären bis“ nennt den spätesten
sinnvollen Zeitpunkt.

| # | Thema | Klären bis | Status |
| --- | --- | --- | --- |
| W1 | Priorität „Must“ passt nicht zur Roadmap | Sprint-Schnitt | entschieden |
| W2 | CSR-Abgleich im MVP, Diff-Ansicht erst in v1 | Sprint-Schnitt | entschieden |
| W3 | `connect-src 'none'` gegen PWA und nachgeladenes zlint | vor v1 | entschieden |
| W4 | CSP nur per nginx, aber Betrieb auf jedem Webserver | Sprint 1 | entschieden |
| W5 | Keys nie anzeigen, aber exportieren und speichern | vor v1 | offen |
| W6 | „Zustand nur im Speicher“ gegen Einstellungen | Sprint 1 | entschieden |
| W7 | ML-DSA: nächste Ausbaustufe oder v2? | vor v1 | entschieden |
| W8 | EKU-Verkettung und Laufzeit-Verschachtelung sind kein RFC 5280 | vor v1 | offen |
| W9 | elkjs gegen das 2-MB-Budget | Sprint-Schnitt | entschieden |
| W10 | Chain-Graph aller Objekte gegen das Rückgrat der Mockups | Sprint-Planung Chain | entschieden |
| U1 | Bezugsgröße der 2 MB | Sprint 1 | entfällt |
| U2 | Vertrauensanker: Was ist eine Root? | vor v1 | offen |
| U3 | TLS beim internen Hosting, `file://` | Sprint 1 | entschieden |
| U4 | Bestand: anhäufen oder ersetzen? | Sprint 2 | entschieden |
| U5 | CSR und Zertifikat mit verschiedenen Keys gegenüberstellen? | Sprint-Planung Abgleich | entschieden |
| U6 | Abnahme „jede Vault-Ausgabe“: welche, und wie testen? | Sprint-Schnitt | entschieden |
| U7 | Sprache, Dark Mode, Tastatur schon im MVP? | Sprint-Schnitt | entschieden |
| U8 | Verschlüsselte Private Keys | Sprint-Planung Parser | entschieden |
| U9 | PKCS#7 ins MVP vorziehen? | Sprint-Schnitt | entschieden |
| U10 | Repository-Plattform, CI, Image-Registry | Sprint 1 | entschieden |
| U11 | Zielgruppe (offene Frage aus den Anforderungen) | vor v1 | entschieden |
| U12 | Gegenprobe der Vault-Metadaten | vor v1 | offen |
| U13 | Schwelle „läuft bald ab“ bei Kurzzeit-Zertifikaten | Sprint-Planung Analyse | entschieden |
| U14 | Zertifikate über eine URL abrufen | nach Sprint 3 | verworfen |
| R1 | Ed25519 und EC-Key-Import in den Zielbrowsern | Sprint 1 | entschieden |
| R2 | Namensvergleich nach RFC 5280 gegen Byte-Vergleich | Sprint-Planung Analyse | entschieden |
| R3 | Byte-Positionen aus `asn1js` | Sprint-Planung Parser | entschieden |
| R4 | Randfälle bei Algorithmen | Sprint-Planung Analyse | entschieden |
| R5 | WebCrypto für ML-DSA in Firefox und Safari | sobald verfügbar | offen |

## Widersprüche

### W1 · Priorität „Must“ passt nicht zur Roadmap

Die Tabelle „Prüfungen“ führt die Pfadvalidierung nach RFC 5280 als Must, die
Roadmap legt sie in v1. Die CSR-Signatur ist Must, wird im MVP aber nicht
genannt. „Verwendung“ (Should) und die Zeitachse haben keine Phase.

**Vorschlag:** Must heißt „Pflicht bis v1“, nicht „im MVP“. Das MVP ist die
Roadmap-Zeile, ergänzt um das, was der Chain-Graph ohnehin braucht:
CSR-Signatur, Laufzeit-Ampel, fehlende Glieder, Reihenfolge und Duplikate.
„Verwendung“ (mit Eingabefeld für den Hostnamen) und die Zeitachse kommen in v1.

**Entscheidung (07.12.2026):** wie vorgeschlagen.

### W2 · CSR-Abgleich im MVP, Diff-Ansicht erst in v1

U3 (CSR ↔ Zertifikat) ist MVP, die Diff-Ansicht mit dem Standardfall
CSR ↔ Zertifikat ist v1.

**Vorschlag:** Das MVP zeigt eine strukturierte Abgleichstabelle: gleicher Key,
Subject, SANs übernommen/fehlend/ergänzt, Erweiterungen. Die allgemeine
Diff-Ansicht in v1 nutzt dieselbe Vergleichslogik aus dem Kern.

**Entscheidung (07.12.2026):** wie vorgeschlagen.

### W3 · `connect-src 'none'` gegen PWA und nachgeladenes zlint

„Kein Netzwerkverkehr nach dem Laden“ mit `connect-src 'none'` verträgt sich
nicht mit allem, was später geplant ist:

- Der Service Worker der PWA lädt seinen Cache per `fetch`. Für ihn gilt die CSP
  seiner eigenen Antwort; mit `connect-src 'none'` scheitert das Vorladen.
- Eine nachgeladene WebAssembly-Datei kommt per `fetch` und braucht zum
  Kompilieren `'wasm-unsafe-eval'`.
- Nachgeladene JavaScript-Teile sind ebenfalls Netzwerkanfragen nach dem Laden
  (über `script-src`, ohne Nutzdaten).

**Vorschlag:** Das Prinzip umformulieren in: „Keine Nutzdaten verlassen den
Browser; Anfragen gehen nur an die eigenen statischen Dateien.“ Die Seite behält
`connect-src 'none'`, der Service Worker bekommt `connect-src 'self'`. Für zlint
wird vor dessen Einbau entschieden. Das MVP betrifft das nicht.

**Entscheidung (07.12.2026):** wie vorgeschlagen.

### W4 · CSP nur per nginx, aber Betrieb auf jedem Webserver

Die CSP soll den Datenschutz „technisch erzwingen“, kommt laut Betrieb aber aus
nginx. Auf anderen Webservern fehlt sie. Außerdem blockiert eine CSP keine
Navigation der ganzen Seite zu einer fremden URL.

**Vorschlag:** CSP zusätzlich als Meta-Tag in `index.html` (siehe
[Auslieferung](auslieferung.md#5-csp-auch-ohne-nginx)); die Formulierung
„erzwungen“ auf `fetch`-artigen Verkehr eingrenzen und Sorgfalt bei
Abhängigkeiten als zweite Säule nennen.

**Entscheidung (07.12.2026):** wie vorgeschlagen.

### W5 · Keys nie anzeigen, aber exportieren und speichern

„Verwaltung von Schlüsseln“ ist nicht im Scope, und Keys sollen nie im Klartext
erscheinen. Gleichzeitig sollen Private Keys „auf ausdrücklichen Wunsch“
exportierbar sein, und eine Analyse soll sich als Datei speichern lassen.

**Vorschlag:** Keys bleiben im Worker (E2). Export ab v1 als eigene Aktion mit
Bestätigung. Gespeicherte Analysen enthalten nie Keys, nur den Vermerk „Key mit
Fingerprint X war geladen“.

**Nachtrag (Sprint 7, V-07-3):** „Extract CSR“ nutzt einen geladenen Key nur
im Worker zum Signieren; heraus geht der CSR, nie der Key. Ohne Key gibt es
eine Konfiguration für `openssl req` statt eines neuen Schlüsselpaars. Der
Punkt bleibt offen für den Export selbst.

### W6 · „Zustand nur im Speicher“ gegen Einstellungen

Sprache und Dark Mode sind umschaltbar. Dürfen diese Einstellungen in
`localStorage`?

**Vorschlag:** Ja, nur Sprache und Theme, nie PKI-Daten. Ohne gespeicherte Wahl
gelten Browsersprache und `prefers-color-scheme`.

**Entscheidung (07.12.2026, Planung Sprint 1, S-01-11):** wie vorgeschlagen.

**Nachtrag (13.12.2026, Sprint 9, S-09-7):** Außer Sprache und Theme speichert
die App, ob die vorsorgliche Prüfung an ist. Weiterhin nie PKI-Daten.

### W7 · ML-DSA: nächste Ausbaustufe oder v2?

Der Abschnitt „Algorithmen“ nennt ML-DSA die „nächste Ausbaustufe“, die Roadmap
legt es in v2.

**Vorschlag:** v2 wie in der Roadmap. Das Prüfer-Verzeichnis (E10) hält den
Einbau klein.

**Entscheidung (13.12.2026, Planung Sprint 9, S-09-1):** vorgezogen als Sprint
S10 direkt nach S9. Vault Enterprise stellt seit 2.2.0 ML-DSA-Zertifikate aus,
und die Lage um elliptische Kurven drängt zum Umstieg (Recherche
[Kryptolage Dezember 2026](../recherche/kryptolage-2026-12.md)).

**Umgesetzt (Sprint 10, 0.4.0):** ML-DSA-44, -65 und -87 nach RFC 9881 in
Zertifikaten, CSRs und Private Keys, geprüft mit `@noble/post-quantum` (E22).

### W8 · EKU-Verkettung und Laufzeit-Verschachtelung sind kein RFC 5280

Die Zeile „Pfadvalidierung (RFC 5280)“ enthält die EKU-Verkettung. RFC 5280
definiert sie nicht; sie ist Verhalten einzelner Implementierungen und Vorgabe
von Root-Programmen. Ebenso ist ein Leaf, das länger gilt als seine CA, nach
RFC 5280 kein Fehler, solange zum Prüfzeitpunkt alles gültig ist.

**Vorschlag:** Jeder Befund nennt die Art seiner Quelle (RFC, CA/B Forum,
Implementierung; siehe Datenmodell). Die Laufzeit-Verschachtelung wird eine
Warnung im Bereich Best Practices.

### W9 · elkjs gegen das 2-MB-Budget

Die nicht-funktionalen Anforderungen verlangen „Kern der App unter 2 MB“
(Zeile „Leistung“). Der Stack schlägt elkjs vor; `elk.bundled.js` (0.12.2) hat
minifiziert 1,65 MB; die Lizenz ist EPL-2.0 oder GPL-3.0.

**Vorschlag:** eigenes Schichtenlayout. Chains haben selten mehr als zehn
Knoten und sind fast baumförmig.

**Entscheidung (07.12.2026):** Die App darf größer werden; das harte Budget
entfällt. elkjs wird genutzt wie in den Anforderungen vorgeschlagen (E8). Die
CI berichtet die Größe bei jedem Build, ohne Limit.

**Nachtrag (07.12.2026, Sprint 5):** elkjs kommt nicht ins Projekt; die Chain
braucht kein Layout (E19, W10).

### W10 · Chain-Graph aller Objekte gegen das Rückgrat der Mockups

Die Anforderungen (Abschnitt Oberfläche, Punkt 1) verlangen „alle geladenen
Objekte als Graph vom Root bis zum Leaf“, Cross-Zertifikate und mehrere Pfade
„als verzweigter Graph, nicht als Liste“. Architektur (E8) und Sprint-Schnitt
planten dafür elkjs mit Verschieben und Zoomen. Die Gestaltung nach E18 und
alle Mockups zeigen dagegen die Chain des gewählten Objekts als Rückgrat; bei
52 Objekten im Bestand zeigt Mockup 09 „1 path, complete“.

**Entscheidung (07.12.2026, S-05-2):** Die Chain zeigt die Pfade der Auswahl
als Rückgrat, weitere Pfade als Zweige am Abzweig (E19). Alle Objekte stehen im
Bestand; jede Auswahl dort zeigt ihre Chain. Verzweigt ist die Darstellung
über die Zweige, nicht über ein freies Layout. E8 ist abgelöst; das
Anforderungsdokument bleibt unverändert.

## Unklarheiten

### U1 · Bezugsgröße der 2 MB

„Kern der App unter 2 MB“: komprimiert oder unkomprimiert, mit Schriften und
Icons?

**Vorschlag:** unkomprimiert, alle beim Start geladenen Dateien (HTML, JS, CSS,
Schriften). Das ist streng und leicht zu messen; die CI prüft es.

**Entfällt (07.12.2026)** mit der Entscheidung zu W9.

### U2 · Vertrauensanker: Was ist eine Root?

Der Browser kommt nicht an den Trust Store des Systems. Für die Anzeige reicht
„selbst ausgestellte CA im Bestand = Root“. Für die Pfadprüfung in v1 braucht es
echte Vertrauensanker. Folge schon im MVP: `fullchain.pem` von certbot endet am
Intermediate, der Graph zeigt die LE-Root als Platzhalter.

**Vorschlag MVP:** wie beschrieben, ohne mitgelieferte Roots. **Vor v1
entscheiden:** Anker nur vom Nutzer markiert, oder zusätzlich ein datierter
Schnappschuss der Mozilla-Rootliste (Größe, Aktualisierung, Vertrauensfrage)?

### U3 · TLS beim internen Hosting, `file://`

WebCrypto gibt es nur im Secure Context (HTTPS oder `localhost`). Wer stellt beim
internen Hosting TLS bereit? Und soll „lokal“ auch heißen, `index.html` direkt
aus dem Dateisystem zu öffnen? Das geht mit ES-Modulen und Worker nicht.

**Vorschlag:** Container spricht HTTP und läuft hinter einem TLS-Endpunkt; die
App erklärt einen fehlenden Secure Context. Lokal heißt Container oder lokaler
Webserver, nicht `file://`.

**Entscheidung (07.12.2026):** wie vorgeschlagen.

### U4 · Bestand: anhäufen oder ersetzen?

Alle Ansichten arbeiten auf „demselben geladenen Bestand“. Ersetzt eine neue
Eingabe den Bestand oder kommt sie hinzu?

**Vorschlag:** Sie kommt hinzu; Duplikate werden über den Fingerprint
zusammengelegt. Einzelne Eingaben lassen sich entfernen, „Alles leeren“ leert
auch den Key-Tresor. Nötig ist das ohnehin für „Vault ↔ Server“-Vergleiche.

**Entscheidung (07.12.2026, Planung Sprint 2, S-02-3):** wie vorgeschlagen;
„Alles leeren“ ohne Rückfrage, weil nichts gespeichert ist.

### U5 · CSR und Zertifikat mit verschiedenen Keys gegenüberstellen?

U3 fragt „gleicher Public Key?“. Automatisch zuordnen lässt sich nur über den
Key. Soll man auch einen CSR und ein Zertifikat mit verschiedenen Keys
gegenüberstellen können, um genau das als Fehler zu sehen?

**Vorschlag:** Automatisch bei gleichem Key. Zusätzlich manuell, wenn genau ein
CSR und ein Leaf im Bestand sind oder der Nutzer beide auswählt. Dann gilt
`MATCH.CSR_KEY_DIFFERS`.

**Entscheidung (07.12.2026, S-06-2):** wie vorgeschlagen. Automatisch bei
gleichem Public Key; automatisch auch bei verschiedenen Keys, wenn genau ein CSR
und genau ein Leaf ohne Partner im Bestand liegen; von Hand über „Compare with
…“ im Tab „Comparison“ eines CSR ohne Partner. Die Zuordnung von Hand geht als
Nachricht an den Worker und gilt, bis eines der beiden Objekte entfernt wird.

### U6 · Abnahme „jede Vault-Ausgabe“: welche, und wie testen?

Das MVP ist fertig, wenn „jede Vault-Ausgabe aus dem Arbeitsalltag korrekt als
Chain angezeigt wird“. Prüfbar wird das erst mit zwei Dingen:

1. **Einer Liste der Ausgaben, die zählen:** welche Befehle oder API-Aufrufe, in
   welcher Ausgabeform, mit welchen Key-Typen, aus welcher Vault-Version. Jede
   Ausgabeform sieht anders aus und braucht eigene Korpusfälle.
2. **Testdaten:** Echte Ausgaben enthalten interne Hostnamen und CA-Namen und
   gehören nicht in ein öffentliches GitHub-Repository.

Kandidaten für die Liste:

- `vault write pki/issue/<rolle>` mit `-format=json`
- dasselbe in der Standardausgabe als Tabelle (ohne `-format=json`)
- einzelne Felder per `-field=certificate` und Ähnliches
- `format=der` und `format=pem_bundle`
- `vault write pki/sign/<rolle> csr=@…`
- API-Antworten per curl, mit `data`-Hülle
- `vault read pki/cert/<serial>`, `pki/cert/ca_chain`
- `intermediate/generate` (CSR) und das Ergebnis von `root/sign-intermediate`
- Kopie aus der Vault-Weboberfläche
- Key-Typen RSA, EC, Ed25519

**Vorschlag:** Du streichst und ergänzt die Liste und nennst die Vault-Version.
Das Ergebnis ist der Abnahmeumfang. Nachgestellt wird jede Ausgabe mit einem
Vault-Dev-Server im Container; diese Fälle kommen ins Repository. Echte Ausgaben
legst du in `corpus/local/` ab, das Git ignoriert; dort laufen sie lokal mit
einer Mindesterwartung (lesbar, jedes Zertifikat auf einem Pfad).

**Entscheidung (07.12.2026):** Alle Kandidaten oben werden unterstützt, mit den
Key-Typen RSA, EC und Ed25519. Der Abnahmeumfang steht als V1 bis V9 im
[Testkorpus](testkorpus.md#31-vault-abnahmeumfang). Vault-Version ist 2.2.2,
wie im Arbeitsalltag; das Docker-Setup pinnt sie mit Digest.

### U7 · Sprache, Dark Mode, Tastatur schon im MVP?

Die nicht-funktionalen Anforderungen nennen sie, die Roadmap ordnet sie keiner
Phase zu.

**Vorschlag:** Grundlagen ab Sprint 1: Kataloge für Deutsch und Englisch,
Design-Tokens für hell und dunkel, Fokusführung. Nachrüsten kostet mehr.
Befundtexte gibt es von Anfang an in beiden Sprachen.

**Entscheidung (07.12.2026):** wie vorgeschlagen.

### U8 · Verschlüsselte Private Keys

Must sind Private Keys in PKCS#1, PKCS#8 und SEC1. Verschlüsselte Keys
(`ENCRYPTED PRIVATE KEY`, alte PEM-Keys mit `Proc-Type`) werden nicht erwähnt;
PKCS#12 mit Passwort ist Should.

**Vorschlag:** Im MVP erkennen und als `INPUT.ENCRYPTED_KEY` melden. Entschlüsseln
ab v2 zusammen mit PKCS#12, weil beide dieselbe Technik brauchen.

**Entscheidung (07.12.2026, Planung Sprint 2, S-02-4):** wie vorgeschlagen.
Verschlüsselte Keys ergeben `INPUT.ENCRYPTED_KEY` statt `INPUT.PRIVATE_KEY`; die
Eingabe zeigt einen neutralen Key-Hinweis.

### U9 · PKCS#7 ins MVP vorziehen?

`.p7b` ist bei Windows und CA-Downloads häufig, aber erst v2. Zertifikate aus
PKCS#7 herauszulösen ist wenig Aufwand.

**Vorschlag:** Im MVP erkennen und als `INPUT.NOT_YET_SUPPORTED` melden. Vorziehen,
wenn `.p7b` in deinem Alltag vorkommt.

**Entscheidung (07.12.2026):** PKCS#7 kommt ins MVP: die enthaltenen Zertifikate
werden gelesen (Sprint 2 mit eigenem Leser statt `X509Certificates` aus `@peculiar/x509`). Enthaltene CRLs
oder signierte Daten meldet `INPUT.PKCS7_EXTRA_CONTENT`. Die Konvertierung
PKCS#7 → PEM bleibt beim Export in v1.

### U10 · Repository-Plattform, CI, Image-Registry

Für Open Source, reproduzierbaren Build und Image-Veröffentlichung: GitHub oder
GitLab, und wohin geht das Image?

**Vorschlag:** Entscheidung vor Sprint 1, weil davon die CI-Konfiguration und der
Secret-Scanner abhängen.

**Entscheidung (07.12.2026):** GitHub, CI mit GitHub Actions, Image in der GitHub
Container Registry (E17).

### U11 · Zielgruppe

Die Anforderungen fragen selbst: nur du, dein Team, Kunden oder öffentlich?
Das betrifft öffentliches Hosting, Vertrauensanker (U2) und die Sorgfalt bei der
Veröffentlichung.

**Vorschlag:** Für das MVP: du und dein Team, Betrieb lokal oder intern. Vor v1
klären.

**Entscheidung (08.12.2026, Sprint 8, S-08-1):** öffentlich nutzbar, ohne
Zusagen zu Verfügbarkeit oder Richtigkeit. Jedes Release erscheint auf GitHub
Pages; README und About-Dialog sagen „ohne Gewähr“. Für internes Hosting bleibt
das Docker-Image. U2 (Vertrauensanker) bleibt bis v1 offen.


### U12 · Gegenprobe der Vault-Metadaten

Vault liefert neben den PEM-Feldern `serial_number`, `authority_key_id` (hex mit
Doppelpunkten) und `expiration` (Unix-Zeit). Weichen sie vom gelesenen
Zertifikat ab, ist die Antwort in sich widersprüchlich.

**Vorschlag:** Vor v1 als eigene Regel mit neuem Befundcode prüfen, sobald die
Regeln aus S4 stehen. Im MVP liest der Vault-Adapter nur PEM-Felder und Rollen
(S-02-10).

## Technische Risiken

### U13 · Schwelle „läuft bald ab“ bei Kurzzeit-Zertifikaten

`VALIDITY.EXPIRES_SOON` warnt fest 30 Tage vor Ablauf (S-03-5). Let’s Encrypt
und Pebble stellen auch Zertifikate für wenige Tage aus; beim Erzeugen des Korpus gab Pebble einem ECDSA-Zertifikat 6 Tage. Für
sie ist die Warnung vom ersten Tag an da und damit Rauschen.

**Vorschlag:** Schwelle relativ zur Laufzeit, z. B. das letzte Drittel, höchstens
30 Tage; oder eine eigene Stufe für Kurzzeit-Zertifikate. Entscheidung in der
Planung von Sprint 4 zusammen mit den Rollen.

**Entscheidung (07.12.2026, S-04-8):** Die Warnung kommt, wenn die Restlaufzeit
unter min(30 Tage, ⅓ der Gesamtlaufzeit) liegt. 90-Tage-Zertifikate warnen wie
bisher ab 30 Tagen, ein 6-Tage-Zertifikat ab 2 Tagen.

### U14 · Zertifikate über eine URL abrufen

Neben Datei, Ablage und Einfügen könnte man eine URL eingeben, und die App holt
die Zertifikate von dort. Das kann zweierlei heißen:

1. **URL einer Website** (`https://example.com`), um deren Server-Chain zu sehen.
   Ein Browser kann den TLS-Handshake nicht per JavaScript auslesen; das ginge
   nur mit einem Backend oder einem lokalen Hilfsprogramm, das die Verbindung
   aufbaut. Beides widerspricht „ohne Backend“ (Leitprinzipien der
   Anforderungen).
2. **URL einer Zertifikatsdatei**, etwa die AIA-Adresse „CA Issuers“ eines
   Ausstellers. Dafür müsste die CSP `connect-src 'none'` gelockert werden
   (Leitprinzip 1). Selbst dann scheitert es meist: Solche Adressen sind fast
   immer `http`, was eine HTTPS-Seite als gemischten Inhalt blockiert, und ihnen
   fehlen die CORS-Header, die `fetch` verlangt. Außerdem verrät jede Anfrage der
   CA, welches Zertifikat gerade untersucht wird.

**Entscheidung (07.12.2026):** verworfen, für beide Fälle. Server-Chains kommen
über die Ausgabe von `openssl s_client -showcerts`, die die Erkennung schon
liest; fehlende Aussteller zeigt der Chain-Graph als Platzhalter mit ihrer
AIA-URL (Sprint 4 und 5), zum Herunterladen von Hand. Neu zu prüfen nur, wenn
sich die Leitprinzipien ändern.

**Nachtrag (07.12.2026, Planung Sprint 6, S-06-17):** Unter dem Einfügefeld
zeigt die App den Befehl `openssl s_client -connect <host>:<port> -servername
<host> -showcerts` zum Kopieren, aus Host und Port zusammengesetzt; die Ausgabe
wird eingefügt. Die App selbst baut keine Verbindung auf; die Leitprinzipien
bleiben unverändert.

### R1 · Ed25519 und EC-Key-Import in den Zielbrowsern

Ed25519 ist in WebCrypto erst seit kurzer Zeit in allen Zielbrowsern vorhanden.
Beim Import von EC-Keys in PKCS#8 ohne eingebetteten Public Key verhalten sich
Browser womöglich unterschiedlich.

**Vorschlag:** Sprint 1 prüft das per Playwright in Chromium, Firefox und WebKit.
Der Key-Abgleich (E9) braucht den Import nur für die Signatur-Probe.

**Ergebnis (07.12.2026, Sprint 1):** Chromium 159, Firefox 159 und WebKit 27.2
prüfen alle Signaturen des MVP (RSA PKCS#1 v1.5 mit SHA-256 und SHA-1, RSA-PSS,
ECDSA P-256/384/521, Ed25519) und importieren RSA-, EC- und Ed25519-Keys in
PKCS#8. **Ausnahme:** WebKit auf macOS lehnt EC-Keys in PKCS#8 ab, deren
ECPrivateKey keinen Public Key enthält; WebKit unter Linux kann es. Safari auf
dem Mac ist damit wahrscheinlich ebenso betroffen.

**Entscheidung:** Ausweg aus S-01-22. Der Key-Parser (Sprint 3) leitet bei
EC-Keys ohne eingebetteten Public Key den Punkt mit `@noble/curves` ab, statt
sich auf den Import zu verlassen. Der E2E-Test hält die Ausnahme als erwarteten
Fehlschlag fest und meldet sich, sobald WebKit sie behebt.

### R2 · Namensvergleich nach RFC 5280 gegen Byte-Vergleich

RFC 5280 (7.1) verlangt einen normalisierten Vergleich; manche Clients
vergleichen Bytes.

**Vorschlag:** normalisiert vergleichen und Abweichungen in der Kodierung als
`CHAIN.NAME_ENCODING_DIFFERS` melden. Umfang der Normalisierung legt die Planung
der Analyse fest.

**Entscheidung (07.12.2026, S-04-3):** Vergleich je RDN, mehrwertige RDNs als
Menge; Werte nach Unicode-NFKC, Kleinschreibung, zusammengefassten Leerzeichen
und ohne Ränder, unabhängig vom String-Typ. Nur normalisiert gleich ergibt
`CHAIN.NAME_ENCODING_DIFFERS`.

### R3 · Byte-Positionen aus `asn1js`

Die ASN.1-Ansicht in v1 braucht für jedes Feld Offset und Länge. Ob `asn1js` das
ausreichend liefert, ist zu prüfen; sonst ein eigener, kleiner DER-Walker für
Stufe 1.

**Entscheidung (07.12.2026, S-03-2):** Stufe 1 ist der eigene DER-Leser aus
Sprint 2, der Positionen von Anfang an mitführt. Auch Stufe 2 ist eigener Code;
`asn1js` und `@peculiar/x509` entfallen in der App.

### R4 · Randfälle bei Algorithmen

Das MVP nennt RSA mit 2048 bis 4096 Bit. Alte Roots haben 1024 Bit, manche CAs
8192. „Unterstützt“ sollte heißen: getestet und garantiert. Andere Größen werden
nach Möglichkeit geprüft und markiert, aber nicht abgelehnt.

**Entscheidung (07.12.2026, S-04-2):** RSA 2048–4096 Bit garantiert und
getestet; 1024 und 8192 Bit werden geprüft, wenn der Browser sie annimmt. Was
WebCrypto nicht importiert oder nicht kennt (Ed448, Brainpool, DSA, ML-DSA),
ergibt `SIG.UNSUPPORTED`, nie „ungültig“. **Nachtrag (Sprint 10):** ML-DSA
prüft der Kern seitdem selbst (E22).

**Ergebnis der Umsetzung (Sprint 4):** Chromium, Firefox und WebKit unter
Linux prüfen 1024 und 8192 Bit; WebKit auf macOS lehnt den Import eines
8192-Bit-Keys ab, die Kante heißt dort „nicht prüfbar“ (`key-import-failed`).
Korpusfall `algorithms/rsa-sizes`, E2E-Test in drei Browsern.

### R5 · WebCrypto für ML-DSA in Firefox und Safari

Chromium 159 kann ML-DSA per WebCrypto, Firefox 159 und Safari 27.2 nicht
(geprüft am 13.12.2026). Sprint 10 prüft und signiert ML-DSA deshalb überall
mit `@noble/post-quantum` im Kern (E22). Der Key-Tresor hält ML-DSA-Keys dafür
als Bytes statt als nicht exportierbare WebCrypto-Keys.

**Vorschlag:** umsteigen, sobald alle drei Zielbrowser ML-DSA in WebCrypto
können: Prüfen und Signieren über `CryptoBackend`, Keys als nicht
exportierbare `CryptoKey`, die Bibliothek fällt weg. Bis dahin bei jedem
Update der Browser im Playwright-Container kurz prüfen.
