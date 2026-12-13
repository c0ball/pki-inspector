# Architektur des PKI Inspectors (MVP)

Stand: 13.12.2026 · abgestimmt

Dieses Dokument plant die Umsetzung des MVP aus der
[Roadmap](../PKI-Inspector-Anforderungen.md#roadmap). Spätere Phasen kommen nur
vor, wo die Architektur sie nicht verbauen darf. Details stehen in eigenen
Dokumenten:

- [Datenmodell](datenmodell.md): Eingaben, Objekte, Beziehungen, Befunde
- [Befundkatalog](befundkatalog.md): alle Befunde des MVP mit Code und Schweregrad
- [Testkorpus](testkorpus.md): Aufbau, Erzeugung, Testarten
- [Auslieferung](auslieferung.md): Dockerfile, nginx, CSP und Sicherheits-Header
- [Offene Punkte](offene-punkte.md): Unklarheiten und Widersprüche in den Anforderungen
- [Gestaltung](../design/README.md): Zielbild, Prinzipien, Tokens, Bausteine, Mockups

## 1. Umfang des MVP

Fertig, wenn jede Vault-Ausgabe aus dem Arbeitsalltag korrekt als Chain
angezeigt wird. Welche Ausgaben das sind, legt der
[Vault-Abnahmeumfang](testkorpus.md#31-vault-abnahmeumfang) fest (V1 bis V9).

| Im MVP | Nicht im MVP |
| --- | --- |
| Eingabe per Drag & Drop, Datei und Paste, mehrere Dateien zugleich; der Bestand wächst mit jeder Eingabe | PKCS#12, CRL: werden erkannt und als „ab v2“ gemeldet |
| Must-Formate: PEM (auch mehrere und gemischte Blöcke), DER, Base64 ohne Header, Vault-JSON mit und ohne `data`-Hülle, Vault-CLI als Tabelle und Einzelfeld, Kopie aus der Vault-Weboberfläche, `pem_bundle`, CSR, Private Keys (PKCS#1, PKCS#8, SEC1) | Pfadvalidierung nach RFC 5280 (v1) |
| PKCS#7 / `.p7b`, vorgezogen aus v2: die enthaltenen Zertifikate (U9) | Konvertierung PKCS#7 → PEM (v1, mit dem Export) |
| Reparatur von kaputtem PEM, Erkennungs-Zusammenfassung je Eingabe | ASN.1-Ansicht, Diff-Ansicht, Zeitachse (v1) |
| Detailansicht mit Klartextnamen, Erklärungen, Fingerprints, Seriennummer hex/dezimal | Export, Konvertierung, openssl-Äquivalente (v1) |
| Chain-Graph: Signatur, Namen und AKI/SKI je Kante; Rolle, Laufzeit-Ampel und Algorithmus je Knoten; Platzhalter für fehlende Glieder; mehrere Pfade | PWA und Offline-Betrieb (v1) |
| Befunde zu Eingabe, Signaturen, Chain-Aufbau, Laufzeit und Abgleich | Verwendung (Hostname, EKU), Best Practices, Profile (v1/v2) |
| CSR ↔ Zertifikat-Abgleich inkl. CSR-Signatur; Key-Abgleich, ohne den Key anzuzeigen | ML-DSA, Brainpool, Ed448 |
| Querschnitt: Deutsch und Englisch, Dark Mode, Tastatur, CSP, Docker-Image | |

Die Abgrenzung folgt den Entscheidungen W1, W2, U7 und U9 in den
[offenen Punkten](offene-punkte.md).

## 2. Pipeline und Laufzeitmodell

Die Pipeline aus den Anforderungen bleibt, verteilt sich aber auf zwei Threads.
Die Oberfläche liest nur Dateien ein und zeigt Ergebnisse. Alles, was fremde
Bytes anfasst, läuft im Analyse-Worker.

```
 Haupt-Thread (Oberfläche)               │  Analyse-Worker (Kern)
                                         │
 Eingabe ───── Name + Bytes ────────────►│  Format-Erkennung ─► Parser ─► Objektmodell
                                         │                                    │
                                         │                                    ▼
 Oberfläche ◄── Snapshot ohne Key-Material ◄──────────────────────────  Analyse-Engine
                                         │
                                         │  Key-Tresor: Private Keys, verlassen den Worker nie
```

Nach jeder Änderung schickt der Worker einen vollständigen, unveränderlichen
Snapshot an die Oberfläche. Bei 50 Zertifikaten ist eine komplette
Neuberechnung billiger und sicherer als inkrementelle Logik; Ergebnisse der
Signaturprüfung werden je Kante zwischengespeichert.

### Module

| Modul | Paket | Aufgabe | Eingang → Ausgang |
| --- | --- | --- | --- |
| `input` | web | Dateien, Drag & Drop und Paste lesen, Größenlimit | Browser-Ereignis → `RawInput` |
| `detect` | core | Format erkennen, PEM reparieren, Fundstellen merken | `RawInput` → `Fragment[]` |
| `parse` | core | Fragmente lesen, zweistufig (ASN.1, dann Typ) | `Fragment` → `PkiObject` oder Lesefehler |
| `model` | core | Bestand führen, Duplikate zusammenlegen, Herkunft halten | `PkiObject[]` → Bestand |
| `analysis` | core | Kanten, Signaturen, Pfade, Rollen, Abgleich, Regeln | Bestand → Graph, Abgleiche, Befunde |
| `findings` | core | Katalog: Code, Schweregrad, Quelle, Texte DE/EN | – |
| `crypto` | core | WebCrypto-Adapter, Prüfer je Algorithmus, Key-Probe | – |
| `oid` | core | OID-Verzeichnis mit Namen und Erklärungen DE/EN | – |
| `worker` | web | Kern hosten, Nachrichtenprotokoll, Key-Tresor, Timeout | – |
| `features/*` | web | Eingabe, Bestand, Chain-Graph, Details, Abgleich, Befunde | Snapshot → Oberfläche |

### 2.1 Format-Erkennung

Die Erkennung arbeitet in dieser Reihenfolge und ruft sich für eingebettete
Inhalte selbst wieder auf:

1. **Text oder binär:** Text ist gültiges UTF-8 (ein BOM wird entfernt) oder
   UTF-16 mit BOM (Windows-Exporte); UTF-16 ohne BOM wird nicht erraten. Binäres,
   das nicht mit einer DER-SEQUENCE beginnt, ist sofort „nicht erkannt“.
2. **JSON:** Ein generischer Walker durchläuft alle Strings und merkt sich den
   Pfad (`data.ca_chain[1]`); jeder String geht erneut in die Erkennung. Ein
   Vault-Adapter erkennt Vault-Antworten an ihren Feldern und benennt die Rollen
   (`certificate`, `issuing_ca`, `ca_chain`, `private_key`). Kubernetes-Secrets
   (`tls.crt` als Base64 von PEM) fallen damit fast kostenlos mit ab. Dieselbe
   Rollenzuordnung gilt für die Tabellenausgabe der Vault-CLI: Der Adapter
   erkennt die Spalten `Key` und `Value` und ordnet die PEM-Blöcke den Feldern zu.
3. **PEM:** Ein eigener toleranter Scanner findet Blöcke auch zwischen fremdem
   Text (Ausgaben von `openssl s_client -showcerts`, `openssl x509 -text`,
   „Bag Attributes“, Vault-Tabellen), repariert CRLF, `\n`-Escapes, Leerzeichen
   und fehlende Umbrüche und hält jede Reparatur fest. Er liest auch das
   Listenformat der Vault-CLI: `[` vor dem ersten Block, mehrere Blöcke in einer
   Zeile, `]` nach dem letzten (siehe [Beobachtungen an Vault 2.2.2](testkorpus.md#32-beobachtungen-an-vault-222)).
4. **Base64 ohne Header** (z. B. `ipa cert-show`): dekodieren, wenn das Ergebnis
   wie DER aussieht.
5. **DER:** Struktur prüfen und Typ bestimmen: Zertifikat, CSR, CRL, PKCS#8,
   PKCS#1, SEC1, SPKI, PKCS#7, PKCS#12. Entscheidend ist der Inhalt, nicht das
   PEM-Label: Manche Quellen liefern PKCS#7 unter `BEGIN CERTIFICATE`. PKCS#7 ist
   ein Behälter; seine Zertifikate gehen als eigene Fragmente weiter.
6. **Sonst:** „nicht erkannt“ mit Grund und den ersten Bytes, nie stilles
   Verwerfen.

Umgesetzt in `packages/core/src/detect/` (Sprint 2) mit einem eigenen, strengen
DER-Leser für die Typbestimmung. Auf demselben DER-Leser liest ab Sprint 3 der
eigene Parser die Felder (2.2). Was erkannt, aber noch nicht gelesen ist, steht
bis dahin als `UnparsedObject` im Bestand (siehe [Datenmodell](datenmodell.md#2-objekte)).

#### Grenzen der Erkennung

Entscheidung S-02-7 zu E12. Wird eine Grenze überschritten, bleibt die Eingabe
mit `INPUT.LIMIT_EXCEEDED` im Bestand und wird nicht weiter zerlegt.

| Grenze | Wert | Folge |
| --- | --- | --- |
| Größe je Eingabe | 5 MB | Oberfläche lehnt über `File.size` ab, ohne zu lesen; im Worker Befund |
| Größe des Bestands | 20 MB | Befund für die Eingabe, die sie überschreitet |
| Fragmente je Eingabe | 500 | weitere Blöcke werden nicht zerlegt |
| JSON-Tiefe | 64 | tiefere Teile werden nicht durchlaufen |
| ASN.1-Tiefe beim Sniffing | 32 | `INPUT.UNREADABLE` (`der-invalid`) |
| Verschachtelung von Behältern | 4 | z. B. JSON → Base64 → PKCS#7 → Zertifikat |
| Worker-Timeout | 10 s je Befehl | Worker wird beendet und neu gestartet, Bestand leer (S-01-12) |

5 MB brauchen in Node je nach Inhalt 40 bis 210 ms (gemessen in Sprint 2), weit
unter dem Timeout.

### 2.2 Parser

- **Stufe 1, ASN.1** (eigener, strenger DER-Leser aus Sprint 2): gelingt bei
  jedem gültigen DER, auch wenn der Inhalt fachlich kaputt ist. Byte-Positionen
  werden von Anfang an mitgeführt; darauf baut die ASN.1-Ansicht in v1 auf.
- **Stufe 2, Typ** (eigene Parser für Zertifikate, CSRs, PKCS#7 und Keys auf dem
  DER-Baum, S-03-2): Scheitert sie, bleibt das Objekt mit Fehlergrund im Bestand.
  Eine unlesbare Erweiterung lässt das übrige Objekt lesbar. Die Korrektheit
  sichert der Abgleich jedes Korpus-Zertifikats mit OpenSSL.
- **Private Keys:** PKCS#1 und SEC1 werden nach PKCS#8 umgesetzt, damit
  WebCrypto sie importieren kann. Import nur als nicht extrahierbarer
  `CryptoKey`.

### 2.3 Analyse-Engine

Feste Stufen, jede arbeitet auf dem Ergebnis der vorigen (Stand Sprint 4,
Code in `packages/core/src/analysis/`, Einzelheiten im
[Datenmodell](datenmodell.md#kanten-und-pfade-sprint-4)):

1. **Index:** Subject in Vergleichsform (`normalized`, RFC 5280, 7.1), SKI,
   SHA-256 des SPKI.
2. **Kantenkandidaten:** Ein Zertifikat ist möglicher Aussteller, wenn der Name
   passt **oder** AKI = SKI gilt. So entstehen auch Kanten, deren Prüfung
   scheitert, und der Graph kann erklären: „Namen passen, Signatur nicht.“
3. **Signaturen:** je Kante, Selbstsignatur bei Issuer = Subject,
   CSR-Signatur; per WebCrypto im Worker, mit Zwischenspeicher je Kante.
   Unbekannte Algorithmen und Keys, die der Browser nicht importiert, ergeben
   „nicht prüfbar“, nie „ungültig“. Nur Kanten mit gültiger oder nicht
   prüfbarer Signatur gelten als angenommen und tragen Pfade.
4. **Rollen:** Root, Intermediate, Leaf, selbstsigniertes Leaf; ein
   Key-Rollover-Link wird Intermediate.
5. **Pfade:** Tiefensuche vom Leaf aufwärts über angenommene Kanten, mit
   Zyklusschutz und Tiefe 10, alle Pfade (Cross-Zertifikate), genau einer
   bevorzugt. Fehlende Aussteller werden Platzhalter mit erwartetem Subject,
   AKI und AIA-URL.
6. **Laufzeit:** Ampel relativ zum Prüfzeitpunkt; gelb unter min(30 Tage,
   ⅓ der Laufzeit).
7. **Abgleich** (Sprint 6, `analysis/comparison.ts`): CSR ↔ Zertifikat und
   Key ↔ Zertifikat/CSR über den SHA-256 des SPKI; bei verschiedenen Keys, wenn
   genau ein CSR und ein Leaf ohne Partner im Bestand liegen, oder von Hand
   (U5). Verglichen werden Subject, SANs und die beantragten Erweiterungen;
   ein Key ohne Public Key gilt als nicht abgleichbar (E9-Nachtrag).
8. **Regeln:** kleine, reine Funktionen auf dem bisherigen Ergebnis
   (`analysis/rules.ts`); jede liefert Befunde mit Code aus dem Katalog,
   Befunde über die Kette nur aus angenommenen Kanten. Die Vault-Gegenprobe
   prüft, ob `issuing_ca` das Zertifikat wirklich signiert hat.

Der Prüfzeitpunkt ist ein Parameter (Standard: jetzt). Das macht Tests
deterministisch und erlaubt „prüfen zum Zeitpunkt X“.

**CSR aus einem Zertifikat** (Sprint 7, `packages/core/src/csr/`): Auf die
Nachricht `extractCsr` sucht die Engine einen importierbaren Private Key mit
dem Public Key des Zertifikats. Mit ihm baut sie einen PKCS#10-CSR (Subject und
die beantragbaren Erweiterungen byteweise aus dem Zertifikat) und signiert ihn
über `CryptoBackend.sign`; heraus geht nur der CSR als PEM. Ohne solchen Key,
bei nicht importierbaren und bei RSA-PSS-Keys entsteht eine Konfiguration für
`openssl req` mit Maskierung der Werte. Ein neues Schlüsselpaar gibt es nicht
(W5).

### 2.4 Oberfläche

- **Aufbau:** links Eingabe und Bestand, in der Mitte die Chain, rechts
  Details oder Abgleich, unten die Befunde. Die Auswahl ist gekoppelt: Ein Klick
  auf Knoten, Befund oder Bestandseintrag zeigt dasselbe Objekt überall.
- **Chain:** die Pfade des gewählten Objekts als Rückgrat (Root oben, Leaf
  unten), weitere Pfade als Zweige, in HTML und CSS aus den Bausteinen `Spine`
  (E19); per Tastatur durchlaufbar. Ein reines Ansichtsmodell
  (`features/chain/chainView.ts`) leitet Rückgrat, Zweige, Kästen und
  Zusammenfassung aus dem Graph ab. Die Chain hat einen Anker: Er folgt der
  Auswahl, außer das gewählte Objekt ist in der gezeigten Chain sichtbar. Ist
  nichts gewählt, wählt die App das erste Leaf der Objektliste.
- **Abgleich:** Tabs „Details | Abgleich“ im Details-Bereich, die Tabelle nach
  Mockup 07; ist der Abgleich offen, wird der Details-Bereich breiter. Ein CSR
  ohne Partner bietet „Compare with …“; die Wahl geht als Nachricht an den
  Worker (S-06-2).
- **Quellen-Links:** Die Quelle eines Befunds (RFC-Abschnitt, X.690) ist ein
  Link in einem neuen Tab mit `rel="noopener noreferrer"` (S-07-6). Das ist
  eine Navigation; die App selbst stellt weiter keine Anfrage, die CSP bleibt
  unverändert.
- **Fremde Strings:** Namen und SANs stammen aus fremden Dateien. React escaped
  sie; `dangerouslySetInnerHTML` ist verboten; Steuer- und Bidi-Zeichen werden
  sichtbar gemacht statt ausgeführt.
- **Warnung bei Keys:** Enthält eine Eingabe einen Private Key, erscheint ein
  deutlicher Hinweis an der Eingabe und im Bestand.
- **Gestaltung:** Richtung C „Präzisionswerkzeug“ (E18). Tokens, Bausteine und
  die Mockups aller Hauptansichten stehen in der
  [Gestaltungsreferenz](../design/README.md); jede Ansicht folgt ihrem Mockup.

## 3. Entscheidungen zur Abstimmung

| # | Entscheidung | Begründung | Alternative |
| --- | --- | --- | --- |
| E1 | Monorepo mit zwei Paketen: `packages/core` (reines TypeScript, ohne DOM und React) und `apps/web` | Grenze technisch erzwungen; Kern in Node testbar, das WebCrypto mitbringt; später eine CLI möglich | ein Paket mit Ordnergrenzen |
| E2 | Ganze Pipeline im Worker, Key-Tresor dort | Keys erreichen die Oberfläche nie; fremde Eingaben isoliert, Worker bei Hängern beendbar; Oberfläche flüssig | nur Signaturprüfung im Worker |
| E3 | Zweistufiges Parsen (ASN.1 immer, Typ wenn möglich), beides mit eigenem Code auf dem DER-Leser (Sprint 3, S-03-2) | „Tolerantes Einlesen“; Grundlage der ASN.1-Ansicht; Positionen und String-Typen liegen direkt vor; keine Laufzeit-Abhängigkeit für das Parsen | `asn1js` und `@peculiar/x509` (ursprüngliche Wahl, bis Sprint 3) |
| E4 | Eigener toleranter PEM-Scanner vor dem Parser | strenge PEM-Leser wie `PemConverter` aus `@peculiar/x509` erwarten die PEM-Grammatik und brechen bei falschen Headern ab | Eingabe vorher per Regex glätten |
| E5 | Generischer JSON-Walker plus Vault-Adapter | Vault in allen Varianten, Kubernetes und andere JSON-Quellen mit einem Mechanismus | fester Parser nur für Vault-Felder |
| E6 | Eigener Graph-Aufbau statt `X509ChainBuilder` | Der Builder liefert laut Doku genau eine Kette; gebraucht werden alle Kandidaten, gescheiterte Kanten, Platzhalter und mehrere Pfade. Signaturen prüft WebCrypto direkt (S-03-2) | Builder nutzen und ergänzen |
| E7 | Befunde als Daten (Code und Parameter), Texte nur im Katalog | Zweisprachigkeit, Tests über Codes, Berichte und JSON-Export später ohne Umbau | Texte in den Regeln |
| E8 | ~~elkjs für das Graph-Layout, in einem eigenen Worker~~ **abgelöst durch E19 (Sprint 5)** | ursprünglich: wie in den Anforderungen vorgeschlagen, Schichtenlayout mit Kantenführung, `elk.bundled.js` (0.12.2) 1,65 MB, EPL-2.0. Die Mockups nach E18 zeigen die Chain als Rückgrat der Auswahl; dafür braucht es kein Layout | eigenes Schichtenlayout; `@dagrejs/dagre` |
| E9 | Key-Abgleich strukturell über den Public Key; fehlt er im EC- oder Ed25519-Key, wird er mit `@noble/curves` abgeleitet (ab Sprint 3, S-03-3); Signatur-Probe nur als letzte Prüfung. **Nachtrag Sprint 6 (S-06-3):** keine Probe; wo der Public Key fehlt (verschlüsselt, Kurve ohne Ableitung), kann WebCrypto den Key auch nicht importieren, der Abgleich meldet dann `MATCH.KEY_CHECK_UNAVAILABLE` | RSA-Keys enthalten n und e, EC- und Ed25519-Keys oft den Public Key. WebKit auf macOS importiert EC-Keys ohne Public Key nicht (R1, Sprint 1), die Probe allein reicht also nicht | nur Signatur-Probe |
| E10 | Algorithmen als Verzeichnis je OID | „nicht prüfbar“ statt „ungültig“; ML-DSA kommt später als Eintrag dazu | feste Fallunterscheidung |
| E11 | Prüfzeitpunkt als Parameter | deterministische Tests; „prüfen zum Zeitpunkt X“ später | immer `Date.now()` |
| E12 | Grenzen für Eingaben und Worker-Timeout; Werte seit Sprint 2 in [2.1](#grenzen-der-erkennung) | feindliche oder kaputte Dateien dürfen die App nicht aufhängen | keine Grenzen |
| E13 | Kein Router, keine Daten in der URL, keine Persistenz von PKI-Daten; nur Sprache und Theme in `localStorage` | Datenschutz; siehe W6 | gar keine Persistenz |
| E14 | Styles als CSS Modules mit CSS-Variablen, kein CSS-in-JS mit Laufzeit-Injection; Inline-Styles aus Bibliotheken nur per CSP-Hash | verträgt sich mit `style-src 'self'` ohne `'unsafe-inline'`; React Aria braucht zwei Hashes (Sprint 1) | Tailwind (ebenfalls CSP-tauglich) |
| E15 | Eigene kleine i18n-Lösung: typisierte Kataloge DE/EN und `Intl.PluralRules` | zwei Sprachen, fehlende Übersetzungen fallen beim Typprüfen auf | i18next |
| E16 | pnpm-Workspace, eingefrorenes Lockfile, exakte Node-Version und Image-Digests gepinnt | reproduzierbarer Build | npm-Workspaces |
| E17 | GitHub: Repository, GitHub Actions als CI, Image in der GitHub Container Registry (`ghcr.io`) | Entscheidung U10; alles an einem Ort, öffentlich nachvollziehbar | GitLab |
| E18 | Gestaltung nach Richtung C „Präzisionswerkzeug“ (Sprint 1b): Hierarchie über Schrift statt Rahmen, Farbe nur für Status, Auswahl und Fokus, Status immer mit Symbol und Text, die Chain als typografisches Rückgrat, selbst gehostete Schriften (Instrument Sans, Fragment Mono), Tokens und Bausteine aus `apps/web/src/components`, Screenshot-Tests im gepinnten Playwright-Container | eigene, ruhige Gestalt für Arbeit unter Zeitdruck; Kontraste und Farbfehlsichtigkeit per Test abgesichert; Mockups und Code laufen nicht auseinander. Details in der [Gestaltungsreferenz](../design/README.md) | Systemschriften und neutrale Palette aus Sprint 1; Richtungen A „Sicherheitsdruck“ und B „Leitstand“ |
| E19 | Die Chain zeigt die Pfade des **gewählten Objekts** als typografisches Rückgrat (E18): der bevorzugte Pfad als Linie mit großen Namen, weitere Pfade als Zweige, Objekte außerhalb des Pfads als Kästen daneben. Gebaut mit HTML und CSS aus den Bausteinen `Spine`, ohne Layout-Bibliothek, Layout-Worker und SVG; gescrollt statt verschoben und gezoomt (Sprint 5, S-05-2) | die Mockups aller Hauptansichten zeigen genau das; ein Rückgrat hat feste Spalten und braucht kein Schichtenlayout. Alle Objekte stehen im Bestand, die Chain erklärt die Auswahl (W10). Spart 1,65 MB und eine EPL-2.0-Abhängigkeit | Gesamtgraph aller Objekte mit elkjs (E8) oder `@dagrejs/dagre` |
| E20 | Jedes Release erscheint zusätzlich auf GitHub Pages (`https://c0ball.github.io/pki-inspector/`), mit den Dateien des Images, das die E2E-Tests geprüft haben. Weil Pages keine Header setzt, startet die App nicht in einem Frame, und der Worker startet aus einem `blob:`-Modul, damit er die Meta-CSP erbt (`worker-src 'self' blob:`). Die App ist damit öffentlich nutzbar, ohne Zusagen (U11) (Sprint 8, S-08-1 bis S-08-11) | Nutzung ohne eigenen Server; dieselben Dateien wie im Container; `connect-src 'none'` gilt auch ohne Header in Seite und Worker | nur das Docker-Image; ein Hoster mit eigenen Headern (Cloudflare Pages, Netlify) |
| E21 | Algorithmen bewerten (Sprint 9): drei Befunde immer an, weil sie auf Terminen oder Regeln beruhen (P-256 an CAs mit den Terminen von Chrome und Microsoft, RSA unter 2048 Bit, SHA-1- und MD5-Signaturen); zwei nur mit dem Schalter „Vorsorgliche Prüfung“, weil sie auf einem Verdacht oder einer fernen Frist beruhen (Kurven laut NSA-Advisory, einmal je Key; NIST IR 8547). Quellen tragen eine feste URL aus dem Katalog, ein Befund kann mehrere haben; die Konstante `ALGORITHM_GUIDANCE_DATE` nennt den Stand, ein Patch-Release aktualisiert ihn. Der Schalter wird neben Sprache und Theme gespeichert (W6) | belegte Termine gehören in jede Prüfung; ein unbelegter Verdacht und eine Frist, die fast jedes Zertifikat trifft, wären immer an nur Lärm. Offline kann die App nichts nachladen, also muss sie sagen, wie alt ihre Bewertung ist | alles immer an; alles hinter dem Schalter; Hinweise aus dem Netz nachladen (widerspricht `connect-src 'none'`) |
| E22 | ML-DSA (FIPS 204, RFC 9881) wird im Kern mit `@noble/post-quantum` geprüft und signiert, als Eintrag im Prüfer-Verzeichnis (E10), nicht über `CryptoBackend`; gleich in allen Browsern und in Node. Der Key-Tresor hält ML-DSA-Keys als erweiterten Secret Key in Bytes, im Worker und nie in einem Snapshot. Die Parametertabelle liegt getrennt von der Bibliothek, damit die Oberfläche sie ohne den Signiercode lesen kann (Sprint 10, S-10-2, S-10-8, S-10-9) | Firefox und Safari kennen ML-DSA in WebCrypto noch nicht (R5); ein Weg statt zwei; der Kern bleibt ohne DOM und in Node testbar | WebCrypto in Chromium und die Bibliothek nur in Firefox und Safari; nur `.cnf` ohne Signieren mit ML-DSA |

## 4. Projektstruktur

```
pki-inspector/
├── README.md
├── LICENSE, NOTICE                Apache 2.0, Drittlizenzen
├── .github/
│   ├── workflows/                 CI: Lint, Tests, E2E, Build, Image
│   └── secret_scanning.yml        Ausnahme für die Testschlüssel im Korpus
├── package.json                   Workspace-Wurzel, Skripte, packageManager-Pin
├── pnpm-workspace.yaml, pnpm-lock.yaml
├── .nvmrc                         exakte Node-Version
├── tsconfig.base.json
├── eslint.config.js               inkl. Importgrenzen zwischen core und web
├── Dockerfile, .dockerignore
├── deploy/
│   └── nginx/
│       ├── default.conf
│       └── security-headers.conf  aus derselben Quelle wie das CSP-Meta-Tag erzeugt
├── packages/
│   └── core/                      @pki-inspector/core – reines TypeScript, kein DOM
│       ├── src/
│       │   ├── detect/            Textdekodierung, PEM-Scanner, Base64, DER-Sniffing, JSON-Walker, Vault-Adapter
│       │   ├── parse/             ASN.1-Stufe, Zertifikat, CSR, Keys, Namen, Erweiterungen
│       │   ├── model/             Typen, Bestand, IDs, Fingerprints, Snapshot
│       │   ├── analysis/          Index, Kanten, Pfade, Rollen, Abgleich
│       │   │   └── rules/         je Bereich eine Datei: input, signature, chain, validity, match
│       │   ├── findings/          Katalog (Codes, Schweregrad, Quellen) und Texte de/en
│       │   ├── crypto/            WebCrypto-Adapter, Prüfer-Verzeichnis, Key-Probe
│       │   ├── oid/               OID-Verzeichnis mit Erklärungen de/en
│       │   └── index.ts           öffentliche API
│       └── test/                  Unit-Tests, Korpus-Test, Leistungstest
├── apps/
│   └── web/                       @pki-inspector/web – React-Oberfläche
│       ├── index.html             mit CSP-Meta-Tag
│       ├── public/
│       ├── design/                Galerie: Bausteine, Referenzbildschirm, Mockups, Live-Screens (nicht im Image)
│       ├── src/
│       │   ├── worker/            Worker-Einstieg, Nachrichtenprotokoll, Key-Tresor, Timeout
│       │   ├── state/             Store: Snapshot und UI-Zustand (Auswahl, Sprache, Theme)
│       │   ├── i18n/              UI-Texte de/en, Sprachumschaltung
│       │   ├── features/
│       │   │   ├── input/         Dropzone, Paste, Erkennungs-Zusammenfassung
│       │   │   ├── inventory/     Bestandsliste
│       │   │   ├── chain-graph/   Layout und SVG-Darstellung
│       │   │   ├── details/       Detailansicht
│       │   │   ├── compare/       CSR ↔ Zertifikat, Key-Abgleich
│       │   │   └── findings/      Befundliste
│       │   ├── components/        Bausteine (Panel, StatusMark, ObjectList, Werte, Dialog …)
│       │   └── styles/            Design-Tokens hell und dunkel, Schriften
│       └── e2e/                   Playwright-Tests; e2e/visual/ für Screenshot-Tests
├── corpus/                        Testkorpus, siehe testkorpus.md
├── tools/
│   └── corpus-gen/                Generator (TypeScript), Docker-Setups für Vault und Pebble
└── docs/
    ├── README.md                  Doku-Index und Arbeitsweise
    ├── PKI-Inspector-Anforderungen.md
    ├── architektur/               dieses Dokument und die Detaildokumente
    └── sprints/                   Sprint-Schnitt und je Sprint ein Planungsdokument
```

Die Code-Ordner entstehen in Sprint 1, sobald diese Struktur abgestimmt ist.

## 5. Technologie

| Bereich | Wahl | Bemerkung |
| --- | --- | --- |
| Sprache | TypeScript 6.0.3, `strict`, `erasableSyntaxOnly` | TypeScript 7, sobald typescript-eslint es unterstützt (S-01-5) |
| Build | Vite 8 | Worker als eigenes Modul, Code-Splitting |
| Oberfläche | React 19.3, React Aria Components, CSS Modules | zugängliche Bausteine ohne `<style>`-Injection (S-01-9) |
| Schriften und Icons | Instrument Sans und Fragment Mono (Fontsource 5.3, OFL-1.1), selbst gehostet; Phosphor Icons 2.1 (MIT) plus eigene Rollen-Symbole | E18, S-01b-7, S-01b-8; ersetzt die Systemschriften aus S-01-10 |
| Zustand | Zustand 5 | S-01-9 |
| Parsing | eigener DER-Leser und eigene Parser im Kern; `@noble/curves` 2.x (MIT) zum Ableiten fehlender Public Keys | E3, S-03-2, S-03-3; `@peculiar/x509` nur als Dev-Abhängigkeit des Korpus-Generators. Für PKCS#12 und CRL in v2 wird neu entschieden |
| Krypto | WebCrypto, im Kern als `CryptoBackend` übergeben (`digest`, `importKey`, `verify`, seit Sprint 7 `sign`) | Prüfen: RSA PKCS#1 v1.5 und PSS, ECDSA P-256/384/521 (DER → r‖s), Ed25519; RSA 2048–4096 Bit zugesichert, andere Größen je Browser (WebKit auf macOS lehnt 8192 ab → nicht prüfbar); SHA-1 wird geprüft, ohne eigenen Befund (S-04-2, R4). Signieren (CSR, S-07-1): RSA PKCS#1 v1.5 mit SHA-256, ECDSA mit SHA-256/384/512 (r‖s → DER), Ed25519. ML-DSA-44/65/87 prüft und signiert der Kern mit `@noble/post-quantum` 0.8.0 statt WebCrypto (E22, R5) |
| Tests | Vitest 5 (Kern in Node, Komponenten im Browser-Modus), Playwright 1.65 (E2E in Chromium, Firefox, WebKit gegen den Container; Screenshot-Tests in Chromium im Playwright-Container), axe-core | S-01-8, S-01-23, S-01-29, S-01b-9 |
| Lint und Format | ESLint 10 mit typescript-eslint und `eslint-plugin-boundaries`, Prettier 3 | core darf nichts aus web und kein DOM importieren; SPDX-Kopf in jeder Quelldatei |
| Paketmanager | pnpm 12, per `packageManager` gepinnt | im Image per `npm install -g`, weil Node 26 kein Corepack mehr mitbringt |
| Node | 26 LTS, exakt gepinnt | S-01-4 |
| Auslieferung | nginx-unprivileged im Docker-Image, veröffentlicht in `ghcr.io`; jedes Release zusätzlich auf GitHub Pages (E20) | siehe [Auslieferung](auslieferung.md) |
| CI | GitHub Actions | siehe E17 |

Die exakten Versionen stehen in [sprint-01-fundament.md](../sprints/sprint-01-fundament.md#versionen) und in `package.json`; sie steigen nur bewusst über Dependabot-PRs.

## 6. Qualität

- **Unit-Tests** im Kern für Erkennung, Parser, Regeln.
- **Korpus-Test:** ein tabellengetriebener Test lädt jeden Fall aus `corpus/` und
  vergleicht Objekte, Pfade und Befunde mit der Erwartung.
- **Katalog-Abdeckung:** ein Test schlägt fehl, wenn ein Befundcode in keinem
  Korpusfall erwartet wird. So gilt „jeder Befund hat einen Testfall“ technisch.
- **E2E:** Datei ablegen → Graph und Befunde erscheinen; keine CSP-Verstöße;
  nach dem Laden keine Netzwerkanfragen; im Container die Sicherheits-Header.
- **Messungen in der CI:** Die Analysezeit für 50 Zertifikate muss unter 1 s
  bleiben (Node-Test mit `perf/fifty-certificates`, auf CI-Runnern 3 s; im
  E2E-Test bis zur Anzeige unter 3 s, S-04-15). Die Größe der beim Start geladenen Dateien wird bei jedem Build
  berichtet (`scripts/size-report.ts`, Zusammenfassung des CI-Laufs), damit
  Sprünge auffallen; ein hartes Limit gibt es nicht (W9). Stand 0.1.0:
  Haupt-JS 730 KB (gzip 217 KB), Worker 132 KB, CSS 57 KB, die ganze Site
  1,1 MB einschließlich Schriften.

Die CI läuft auf GitHub Actions (E17).

## 7. Vorausschau

Was das MVP vorbereitet, damit spätere Phasen keinen Umbau brauchen:

| Später | Vorbereitung im MVP |
| --- | --- |
| Pfadvalidierung RFC 5280 (v1) | weitere Analysestufe auf den gefundenen Pfaden; Vertrauensanker klären (U2) |
| ASN.1-Ansicht (v1) | DER und Byte-Positionen je Objekt aus Stufe 1 |
| Diff-Ansicht (v1) | Vergleichsfunktionen im Kern; der CSR-Abgleich nutzt sie schon |
| Export und Konvertierung (v1) | DER je Objekt im Modell; Keys nur über eine eigene Worker-Aktion |
| PWA (v1) | Service Worker braucht eine eigene CSP (W3) |
| PKCS#12 (v2) | Passwort geht direkt in den Worker; alte Exporte mit RC2 oder 3DES brauchen JS-Krypto, weil WebCrypto beide nicht kennt |
| ML-DSA (v2) | Prüfer-Verzeichnis je OID (E10) |
| Wiedererkennungszeichen je Zertifikat (Idee, S-01b-21) | aus dem SHA-256 berechnete Rosette aus Richtung A, damit dasselbe Zertifikat und Duplikate überall auffallen; bei S5 neu prüfen |
| zlint als WebAssembly (später) | braucht `'wasm-unsafe-eval'` und eine Lösung für `connect-src` (W3) |
