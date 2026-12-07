# Sprint 02: Eingabe und Erkennung

Stand: 07.12.2026 · abgestimmt

## Ziel

Nach diesem Sprint wird jede Eingabe aus dem Must-Umfang erkannt, in Fragmente
zerlegt und verständlich zusammengefasst, z. B. „Vault-JSON: 1 Zertifikat,
2 CA-Zertifikate, 1 Private Key“. Dateien lassen sich ablegen, auswählen oder
einfügen; der Bestand wächst, lässt sich verkleinern und leeren. Private Keys
landen sofort im Key-Tresor des Workers. Felder der Objekte liest erst S3.

## Scope

| Im Sprint | Nicht im Sprint |
| --- | --- |
| Eingabe per Ablage, Dateiauswahl, Einfügefeld und Einfügen überall in der App; mehrere Dateien zugleich; Größenprüfung vor dem Lesen | Felder von Zertifikaten, CSRs und Keys lesen (S3); Namen, Laufzeit-Ampel und Details in der Oberfläche |
| Textdekodierung (UTF-8, UTF-16 mit BOM), Unterscheidung Text/binär | Ableiten fehlender Public Keys, z. B. Ed25519 aus PKCS#8 v1 (S3) |
| toleranter PEM-Scanner mit Reparaturen und dem Listenformat der Vault-CLI | Entschlüsseln verschlüsselter Keys, PKCS#12 und CRL (v2) |
| Base64 ohne Header, eigener DER-Leser mit Grenzen und Typbestimmung | Gegenprobe der Vault-Metadaten `serial_number`, `authority_key_id`, `expiration` (Idee für vor v1) |
| JSON-Walker, Vault-Adapter für JSON und Tabelle, `pem_bundle`, Rollen der Felder | Signaturen, Kanten, Pfade, `VAULT.ISSUING_CA_NOT_ISSUER` (S4) |
| PKCS#7 als Behälter: enthaltene Zertifikate werden eigene Fragmente | Filter und Aufklappen in der Befundliste (S4) |
| Fragmente mit Fundstelle, Sequenzen, Reparaturen, Lesefehlern; Duplikate über SHA-256 des DER | |
| Private Keys sofort in den Key-Tresor; Key-IDs aus dem Public Key, wo er offen in der Struktur liegt | |
| Bestand: hinzufügen, einzeln entfernen, alles leeren | |
| Eingabekarten mit Zusammenfassung und Fragmentzeilen, Key-Hinweis, einfache Befundliste | |
| Korpus `formats/` per Generator, `vault/` mit V1–V9 per Vault-Generator | |

Bezug zu den Anforderungen: Must-Formate (PEM, DER, Base64, PKCS#7, Vault-JSON,
Vault-CLI-Tabelle, einzelne Felder, Kopie aus der Weboberfläche,
`pem_bundle`), Leitprinzip Datenschutz (Keys verlassen den Worker nie).

**Befunde:** `INPUT.REPAIRED`, `INPUT.UNRECOGNIZED`, `INPUT.UNREADABLE`,
`INPUT.NOT_YET_SUPPORTED`, `INPUT.PKCS7_EXTRA_CONTENT`, `INPUT.LABEL_MISMATCH`,
`INPUT.PRIVATE_KEY`, `INPUT.ENCRYPTED_KEY`, `INPUT.LIMIT_EXCEEDED`,
`CHAIN.DUPLICATE`.

**Gestaltungsreferenz:** Mockups [01 Erster Start](../design/mockups/01-first-start-light.png),
[02 Eingabe](../design/mockups/02-input-light.png),
[08 Worker-Fehler](../design/mockups/08-worker-error-light.png); Bausatz
`InputCard` in `apps/web/design/kit/`. Mockup 02 zeigt den Zielzustand nach S3
mit Namen; S2 liefert die Fragmentzeilen ohne Namen (S-02-5).

## Vorab geprüft

- **Architektur und Sprint-Schnitt** gelten. Ergänzungen: konkrete Grenzen für
  E12 (S-02-7), SPKI als „noch nicht unterstützt“ im Befundkatalog (S-02-14).
- **Datenmodell:** Typen für Eingaben, Fragmente, Fundstellen und Vault-Rollen
  liegen schon im Kern (`packages/core/src/model/inputs.ts`). Die Engine
  speichert Eingaben bisher nur, ohne Erkennung.
- **Offene Punkte:** U4 und U8 werden hier entschieden (S-02-3, S-02-4). Die
  Vault-Gegenprobe der Metadaten aus dem Sprint-Schnitt entfällt im MVP (S-02-10).
- **Abhängigkeiten:** Im Kern gibt es keinen ASN.1-Parser; `tools/corpus-gen`
  hat einen eigenen kleinen DER-Helfer. `@peculiar/x509` 3.1.0 (MIT, 27.10.2026)
  ist frei von der Mindestwartezeit von pnpm.
- **Vault:** `hashicorp/vault:2.2.2` hat weiterhin den Digest aus der Architektur
  (`sha256:dfa48c2f…7ad6`). Die Beobachtungen an Vault 2.2.2 im Testkorpus-
  Dokument sind die Grundlage für Scanner und Adapter.
- **Abdeckung:** Ab S2 gilt die Mindestabdeckung von 90 % der Zeilen für
  `packages/core` (S-01-28).

## Entscheidungen

| # | Entscheidung | Begründung |
| --- | --- | --- |
| S-02-1 | Voller Scope aus dem Sprint-Schnitt in einem Sprint, einschließlich Vault-Generator für V1–V9 | die Erkennung lässt sich ohne echte Vault-Ausgaben nicht abnehmen |
| S-02-2 | Branch `sprint/02-eingabe`, Dokument `sprint-02-eingabe.md`, Entscheidungen `S-02-N`; Planungsdokument als erster Commit, Push und Draft-PR nach Freigabe | wie S-01-3 |
| S-02-3 | **Entscheidet U4:** Eine neue Eingabe kommt zum Bestand hinzu. Dasselbe Zertifikat oder derselbe CSR wird über den SHA-256 des DER ein Objekt mit mehreren Fundstellen. Eingaben lassen sich einzeln entfernen; „Alles leeren“ leert auch den Key-Tresor, ohne Rückfrage | nötig für Vergleiche „Vault ↔ Server“; nichts ist gespeichert, also ist nichts verloren |
| S-02-4 | **Entscheidet U8:** Verschlüsselte Keys (`ENCRYPTED PRIVATE KEY`, PEM mit `Proc-Type: 4,ENCRYPTED`) werden erkannt, nicht entschlüsselt. Befund `INPUT.ENCRYPTED_KEY` (Hinweis) statt `INPUT.PRIVATE_KEY`; die Eingabe zeigt einen neutralen Key-Hinweis. Entschlüsseln in v2 mit PKCS#12 | ohne Passwort ist der Inhalt unbrauchbar; dieselbe Technik wie PKCS#12 |
| S-02-5 | Die Oberfläche zeigt je Eingabe die Fragmente mit Typ, Vault-Rolle, Fundstelle und den ersten Bytes des SHA-256 als Kennung. Namen, Laufzeit und Details kommen mit S3; Graph und Details bleiben leer | kein vorgezogenes Parsen von Namen und String-Typen |
| S-02-6 | Eigener, strenger DER-Leser (TLV) im Kern mit Grenzen für Tiefe und Länge, für Typbestimmung und PKCS#7. `asn1js` und `@peculiar/x509` kommen erst in S3 (R3) | kleine, prüfbare Fläche gegen feindliche Eingaben; keine Laufzeit-Abhängigkeit für die Erkennung |
| S-02-7 | **Grenzen (E12):** 5 MB je Eingabe, 20 MB im Bestand, 500 Fragmente je Eingabe, JSON-Tiefe 64, ASN.1-Tiefe 32 beim Sniffing, Verschachtelung von Behältern 4. Überschreitung: `INPUT.LIMIT_EXCEEDED` (Fehler), Eingabe bleibt mit dem Befund im Bestand und wird nicht weiter zerlegt. Zu große Dateien lehnt die Oberfläche über `File.size` ab, ohne sie zu lesen. Worker-Timeout bleibt 10 s | feindliche oder kaputte Eingaben dürfen nichts aufhängen |
| S-02-8 | Text, wenn gültiges UTF-8 (BOM wird entfernt) oder UTF-16-BOM (LE/BE); sonst binär. Kein UTF-16 ohne BOM | Windows-Werkzeuge schreiben ein BOM |
| S-02-9 | `INPUT.REPAIRED` nur bei Eingriffen in den Block: `\n`-Escapes, fehlende Umbrüche, Einrückung oder Leerzeichen im Block, falsche Zeilenlängen, fehlendes Padding. Keine Reparatur: CRLF, Text um die Blöcke, Listenformat der Vault-CLI; die Fundstelle hält sie fest. Reparaturen stehen einzeln am Fragment | sonst trüge jede `s_client`-Ausgabe einen Hinweis |
| S-02-10 | Keine Gegenprobe der Vault-Metadaten im MVP; der Adapter liest nur PEM-Felder und Rollen. `VAULT.ISSUING_CA_NOT_ISSUER` bleibt in S4; die Metadaten-Prüfung steht als U12 in den offenen Punkten vor v1 | braucht geparste Felder und einen neuen Befundcode |
| S-02-11 | Vault-Generator: Docker Compose mit `hashicorp/vault:2.2.2` (Digest aus der Architektur) und `tools/corpus-gen/vault/generate.sh`; Root- und Intermediate-Mount mit langer TTL, Rollen für RSA, EC, Ed25519; Ausgaben V1–V8 unverändert unter `corpus/vault/`; committet, die CI erzeugt sie nicht neu. `corpus/vault/**` und `corpus/formats/**` in `.github/secret_scanning.yml` | echte Vault-Formate, reproduzierbar; enthaltene Keys sind Testschlüssel |
| S-02-12 | V9 (Kopie aus der Weboberfläche): zuerst per Playwright gegen den Dev-Server automatisieren; gelingt das nicht verlässlich, kopiert der Projektinhaber einmal von Hand nach der Anleitung im Korpus-README | echtes Format der Weboberfläche |
| S-02-13 | Generator für `formats/`: `@peculiar/x509` 3.1.0 als Dev-Abhängigkeit in `tools/corpus-gen`; kleine Chain aus den Testschlüsseln, daraus alle Varianten (CRLF, `\n`-Escapes, ohne Umbrüche, Leerzeichen, UTF-16 mit BOM, `x509 -text`, `s_client -showcerts`, „Bag Attributes“, gemischte Blöcke, Base64 ohne Header, DER; PKCS#7 als DER, PEM `PKCS7` und `CMS`, falsch gelabelt als `CERTIFICATE`, mit CRL); PKCS#7 zusätzlich einmal per `openssl crl2pkcs7` als Gegenprobe | volle Kontrolle über die Bytes |
| S-02-14 | Erkannte Typen: Zertifikat (auch `TRUSTED CERTIFICATE`, Vertrauens-Teil ignoriert), CSR (`CERTIFICATE REQUEST`, `NEW CERTIFICATE REQUEST`), Private Key (PKCS#1, PKCS#8, SEC1, verschlüsseltes PKCS#8, PEM mit `Proc-Type`), PKCS#7 als Behälter. PKCS#12, CRL und einzelner Public Key (SPKI) ergeben `INPUT.NOT_YET_SUPPORTED` mit Parameter `type`. Gründe `INPUT.UNRECOGNIZED`: `binary-unknown`, `pem-label-unknown`, `openssh-key`, `json-without-pki`, `text-without-pki`, `der-unknown`. Gründe `INPUT.UNREADABLE`: `base64-invalid`, `pem-end-missing`, `der-truncated`, `der-invalid`. Jeder dieser Befunde nennt die ersten 16 Bytes hex | verständliche Gründe statt stillem Verwerfen |
| S-02-15 | Key-IDs schon in S2: `key:` + SHA-256 des SPKI, wenn der Public Key offen in der Struktur liegt (RSA immer, SEC1 und PKCS#8-EC meist, Ed25519 in PKCS#8 v2); sonst Zufalls-ID, bis S3 ihn ableitet. Nie ein Hash über geheime Bytes | doppelter Key im `pem_bundle` wird ein Objekt |
| S-02-16 | Körnung: `INPUT.PRIVATE_KEY` und `INPUT.ENCRYPTED_KEY` einmal je Eingabe mit `count`; `CHAIN.DUPLICATE` nur innerhalb einer Sequenz (PEM-Datei, `ca_chain`, PKCS#7); gleiche Objekte über Eingaben oder Felder hinweg still zusammengelegt; alle übrigen Codes je Fragment. Befundtexte DE/EN schreibt die Umsetzung und legt sie im PR zur Durchsicht vor | keine doppelten Warnungen; Regel der Sequenz aus dem Datenmodell |
| S-02-17 | Korpus: `expect.fragments` (Typ, Fundstelle, Vault-Rolle, Reparaturen, Sequenz) im Schema, `paths` und `aliases` optional bis S4; etwa 18 Fälle in `formats/`, etwa 25 in `vault/` | Erkennung vollständig prüfbar, bevor es Pfade gibt |
| S-02-18 | Eingabe: jede Datei eine Eingabe; Ordner werden mit Hinweis übersprungen; Einfügungen heißen „Eingefügter Text“, „Eingefügter Text 2“ …; Einfügen überall außer in Eingabefeldern und Dialogen; verzögerter Ladezustand während der Analyse; Worker-Fehler wie in S1 | vorhersehbar, ohne rekursives Einlesen |
| S-02-19 | Oberfläche nach Mockup 01, 02 und 08: Eingabe (Ablage, Dateiauswahl, Einfügefeld mit „Analysieren“ und ⌘/Strg+Enter), Bestand (Eingabekarten mit Fragmentzeilen, Key-Hinweis, Entfernen, „Alles leeren“), einfache Befundliste mit Titel und Text aus dem Katalog. Bausatz-Teile wandern nach `src/features/input` und `src/features/inventory` | Gestaltungsreferenz E18 |
| S-02-20 | Keine neue Laufzeit-Abhängigkeit in Kern und App; nur `@peculiar/x509` 3.1.0 als Dev-Abhängigkeit im Generator | S-02-6 |
| S-02-21 | Mockups 02 und 03 bleiben der Zielzustand nach S3; die Gestaltungsreferenz vermerkt den Zwischenstand von S2. Screenshot-Baselines des Gerüsts werden erneuert | Mockups gelten über mehrere Sprints |

### Grenzen

| Grenze | Wert | Folge |
| --- | --- | --- |
| Größe je Eingabe | 5 MB | Oberfläche lehnt ab, ohne zu lesen; im Worker `INPUT.LIMIT_EXCEEDED` |
| Größe des Bestands | 20 MB | `INPUT.LIMIT_EXCEEDED` für die Eingabe, die sie überschreitet |
| Fragmente je Eingabe | 500 | weitere Blöcke werden nicht zerlegt, Befund |
| JSON-Tiefe | 64 | tiefere Teile werden nicht durchlaufen, Befund |
| ASN.1-Tiefe beim Sniffing | 32 | `INPUT.UNREADABLE` (`der-invalid`) |
| Verschachtelung von Behältern | 4 | z. B. JSON → Base64 → PKCS#7 → Zertifikat; tiefer: Befund |
| Worker-Timeout | 10 s | wie S-01-12 |

### Parameter der Befunde

| Code | Bezug | Parameter |
| --- | --- | --- |
| `INPUT.REPAIRED` | Fragment | `repairs` (Liste der Reparaturen) |
| `INPUT.UNRECOGNIZED` | Fragment oder Eingabe | `reason`, `firstBytes` |
| `INPUT.UNREADABLE` | Fragment | `reason`, `firstBytes`, `type` |
| `INPUT.NOT_YET_SUPPORTED` | Fragment | `type` (`pkcs12`, `crl`, `public-key`) |
| `INPUT.PKCS7_EXTRA_CONTENT` | Fragment | `content` (`crl`, `signed-data`) |
| `INPUT.LABEL_MISMATCH` | Fragment | `label`, `detected` |
| `INPUT.PRIVATE_KEY` | Eingabe | `count` |
| `INPUT.ENCRYPTED_KEY` | Eingabe | `count` |
| `INPUT.LIMIT_EXCEEDED` | Eingabe | `limit`, `value` |
| `CHAIN.DUPLICATE` | Fragment | `first` (Fundstelle des ersten Vorkommens) |

## Aufgaben

1. **Planungsdokument** als erster Commit; Statustabelle.
2. **DER-Leser:** TLV mit Grenzen (Tiefe, Länge, Verschachtelung), Byte-Positionen,
   Typbestimmung für Zertifikat, CSR, CRL, PKCS#8, verschlüsseltes PKCS#8,
   PKCS#1, SEC1, SPKI, PKCS#7, PKCS#12; Unit-Tests mit gekürzten und bösartigen
   Eingaben.
3. **Text und PEM:** Textdekodierung; PEM-Scanner mit Reparaturen, Labels, Text
   um Blöcke, Vault-Listenformat, `Proc-Type`; Base64 ohne Header.
4. **JSON und Behälter:** JSON-Walker mit Pfaden; Vault-Adapter für JSON (mit und
   ohne `data`-Hülle) und Tabelle; `pem_bundle`; Kubernetes-Secrets fallen mit
   ab; PKCS#7 mit Zertifikaten, CRLs und signierten Daten.
5. **Erkennung und Bestand:** Ablauf mit Grenzen; Fragmente, Sequenzen,
   Reparaturen, Lesefehler; Objekte mit SHA-256-ID und Fundstellen; Key-IDs
   (S-02-15) und Key-Tresor im Worker; Befunde mit Texten DE/EN; Test, dass
   kein Snapshot Key-Bytes enthält.
6. **Korpus-Erzeugung:** Schema erweitern; Generator für `formats/`;
   Docker-Setup und Skript für V1–V8; V9 (S-02-12); Ausnahmen im Secret Scanning.
7. **Korpus-Runner** prüft Behälter, Fragmente, Objekte, Befunde vollständig;
   alle Fälle grün; Abdeckung `packages/core` ≥ 90 %.
8. **Oberfläche:** `features/input` (Ablage, Datei, Einfügefeld, Einfügen überall,
   Größenprüfung), `features/inventory` (Eingabekarten, Fragmentzeilen,
   Key-Hinweis, Entfernen, Leeren), einfache Befundliste; Texte DE/EN.
9. **Tests der Oberfläche:** Komponententests, E2E in drei Browsern,
   Screenshot-Baselines, axe.
10. **Doku** nach der Tabelle „Doku-Update-Pflicht“.
11. **Abnahme** durch den Projektinhaber mit eigenen Vault-Ausgaben;
    „Ergebnis“ in diesem Dokument.

## Tests und Korpus

- **Korpus `formats/`** (etwa 18 Fälle): je Variante aus S-02-13 ein Fall mit
  erwarteten Fragmenten, Reparaturen und Befunden.
- **Korpus `vault/`** (etwa 25 Fälle): V1 (RSA, EC, Ed25519, Leaf aus dem
  Root-Mount), V2 (RSA, EC), V3 (vier Felder), V4 (`der`, `pem_bundle` als JSON
  und Tabelle), V5 (RSA, EC, Ed25519 mit CSR und Key), V6 (`issue`, `sign` mit
  `data`-Hülle), V7 (JSON und Tabelle), V8, V9.
- **Unit (Node):** DER-Leser mit Grenzfällen; PEM-Scanner je Reparatur; JSON-Walker
  und Vault-Adapter; Grenzen; Key-IDs; Katalog-Abdeckung für die 10 Codes;
  kein Key im Snapshot.
- **Komponenten (Browser-Modus):** Ablage, Einfügefeld, Einfügen überall,
  Größenprüfung, Eingabekarte, Entfernen und Leeren.
- **E2E (drei Browser):** siehe Abnahme.
- **Screenshot-Tests:** Gerüst mit leerem und gefülltem Bestand, hell und dunkel.

## Im Sprint zu prüfen

| Prüfung | Ausweg, falls nein |
| --- | --- |
| Lässt sich V9 per Playwright aus der Vault-Weboberfläche kopieren? | Projektinhaber kopiert einmal von Hand (S-02-12) |
| Liefern alle drei Browser beim Ablegen von Ordnern ein erkennbares Signal (`webkitGetAsEntry`)? | Ordner an Größe 0 und fehlendem Typ erkennen, Hinweis „nicht lesbar“ |
| Greift das `paste`-Ereignis in allen drei Browsern auch ohne fokussiertes Feld? | Einfügen nur über das Einfügefeld |
| Bleiben 5 MB Eingabe mit vielen Blöcken unter dem Timeout von 10 s? | Grenze für Fragmente senken |

## Doku-Update-Pflicht

| Datei | Änderung | Wann |
| --- | --- | --- |
| `docs/sprints/README.md` | Stand von S2 | jetzt und nach der Umsetzung |
| `docs/architektur/README.md` | Grenzen aus S-02-7 bei E12; Ablauf der Erkennung, falls er von 2.1 abweicht | Umsetzung |
| `docs/architektur/datenmodell.md` | Gründe der Lesefehler, Key-IDs in S2, Abweichungen der Typen | Umsetzung |
| `docs/architektur/befundkatalog.md` | `INPUT.NOT_YET_SUPPORTED` auch für SPKI; Parameter der Codes | Umsetzung |
| `docs/architektur/offene-punkte.md` | U4 und U8 entschieden; U12 „Gegenprobe der Vault-Metadaten“ vor v1 | mit diesem Planungsdokument |
| `docs/architektur/testkorpus.md` | Generator für `formats/` und Vault, Schema mit `expect.fragments` | Umsetzung |
| `docs/design/README.md` | Zwischenstand von S2 gegenüber Mockup 02 und 03 | Umsetzung |
| `corpus/README.md` | Aufbau der neuen Ordner, Erzeugung, Anleitung für V9 (englisch) | Umsetzung |
| `.github/secret_scanning.yml` | `corpus/vault/**`, `corpus/formats/**` | Umsetzung |
| dieses Dokument | Abschnitt „Ergebnis“ | nach der Umsetzung |

## Abnahme

- [x] Alle Fälle in `formats/` und `vault/` grün: Behälter, Fragmente, Typen, Vault-Rollen, Reparaturen, Befunde, jeweils vollständig.
- [x] Jede Vault-Ausgabe V1–V9 ergibt die richtige Zusammenfassung.
- [x] Ein Test belegt, dass kein Snapshot Bytes eines Private Keys enthält, auch nicht bei verschlüsselten Keys und `pem_bundle`.
- [x] Katalog-Abdeckung grün für die 10 Codes von S2; Abdeckung `packages/core` ≥ 90 %.
- [x] E2E in drei Browsern: Vault-JSON ablegen → Zusammenfassung und Key-Hinweis; eingefügter Text wird erkannt; UTF-16-Datei wird gelesen; zu große Datei wird abgelehnt, ohne gelesen zu werden; Eingabe entfernen und Bestand leeren; keine CSP-Verstöße, keine Anfragen nach dem Laden.
- [x] Screenshot-Baselines für die neuen Ansichten; axe ohne Verstöße.
- [ ] Der Projektinhaber hat die Eingabe im Browser mit eigenen Vault-Ausgaben ausprobiert.

## Ergebnis

Umgesetzt am 07.12.2026 auf `sprint/02-eingabe`, PR #7. Lokal grün: Lint,
Typen, Lint-Probe, 122 Kern- und Korpustests (Abdeckung `packages/core` 93 %
der Zeilen), 148 Web- und Komponententests, E2E in drei Browsern (bis auf die
bekannte R1-Ausnahme von WebKit auf macOS), 43 Screenshot-Tests. Offen ist die
Abnahme durch den Projektinhaber mit eigenen Vault-Ausgaben.

### Ergebnisse der Prüfungen

| Prüfung | Ergebnis |
| --- | --- |
| Lässt sich V9 per Playwright aus der Vault-Weboberfläche kopieren? | ja, über die Kopier-Schaltflächen und die Zwischenablage; der Generator erzeugt V9 mit den übrigen Fällen |
| Liefern alle drei Browser beim Ablegen von Ordnern ein erkennbares Signal? | automatisch nicht prüfbar: Playwright kann keine echten Ordner ablegen. Ein Komponententest prüft den Hinweis für Ordner-Einträge; die Prüfung von Hand in drei Browsern gehört zur Abnahme |
| Greift das `paste`-Ereignis in allen drei Browsern auch ohne fokussiertes Feld? | ja; der E2E-Test fügt per Tastatur ein, während kein Feld den Fokus hat. Ein künstliches `ClipboardEvent` taugt nicht als Test: Firefox gibt ihm leere `clipboardData` |
| Bleiben 5 MB Eingabe mit vielen Blöcken unter dem Timeout von 10 s? | ja; in Node 40 bis 210 ms je nach Inhalt, am langsamsten 5 MB Text ohne PKI-Inhalt |

### Abweichungen vom Plan

- **Vault-Generator in TypeScript** (`tools/corpus-gen/src/vault.ts`) statt
  `generate.sh` (S-02-11): JSON-Antworten auswerten, Erwartungen berechnen und
  V9 per Playwright kopieren ging in einer Sprache einfacher. Dafür kamen
  `@peculiar/asn1-schema`, `reflect-metadata` und `playwright` als
  Dev-Abhängigkeiten von `tools/corpus-gen` dazu (S-02-20); App und Kern haben
  keine neue Abhängigkeit.
- **V9 automatisiert** (erste Option von S-02-12); das Korpus-README beschreibt
  das Kopieren von Hand nur noch als Ausweg.
- **Intermediate samt Root importiert**, wie im Tutorial von HashiCorp. Im
  ersten Lauf endete jede `ca_chain` beim Intermediate; die Beobachtungen aus der
  Erkundung zeigten die Root mit.
- **Key-IDs ohne Public Key** sind `key:<InputId>-<n>` statt einer Zufalls-ID
  (S-02-15), damit Snapshots und Tests reproduzierbar bleiben.
- **Befund-Parameter sind Codes** (`base64-invalid`, `certificate`), die die
  Oberfläche übersetzt, statt fertiger Texte. Die Texte DE/EN stellen deshalb
  keinen Artikel vor einen Parameter; drei Texte wurden dafür umformuliert.
- **Datenmodell:** `UnparsedObject` und `InventoryObject` für Zertifikate und
  CSRs, die erkannt, aber noch nicht gelesen sind; `detectedType` kennt
  `public-key`.
- **Korpus:** 27 Fälle in `formats/` (geplant etwa 18) und 22 in `vault/`
  (geplant etwa 25: V3 liegt als ein Fall mit vier Dateien vor). Die
  Beschreibung von V2 behauptete eine AIA-Warnung über der Tabelle; Vault gibt
  sie bei `issue` nicht aus und schreibt Warnungen ohnehin nach stderr. Ein
  Unit-Test belegt jetzt, dass eine Terminal-Kopie mit Warnung erkannt wird.
- **Oberfläche:** Kopf der Eingabe mit Symbol-Schaltflächen, Fragmentzeilen mit
  Typ und Kennung, Fundstelle darunter; Einzelheiten im
  [Zwischenstand der Gestaltungsreferenz](../design/README.md#zwischenstand-nach-sprint-2).
- **E2E-Grenzen:** Chromium liest Dateien aus einem künstlichen Drop nicht
  (`webkitGetAsEntry()` gibt `null`, React Aria überspringt sie). Der Datei-Drop
  läuft deshalb in Firefox und WebKit, ein Text-Drop in allen drei Browsern.

### Unterwegs behobene Fehler

- Reparaturen hingen an Blöcken, die gar nicht gelesen werden (OpenSSH, PGP).
- Binäre Dateien wie JPEG galten als „nicht lesbar“ statt „nicht erkannt“.
- `vault read pki_int/cert/<serial>` wurde nicht als Vault erkannt; der Adapter
  kennt jetzt auch `authority_key_id` und `revocation_time`.
- Der Text eines Hinweises wurde doppelt vorgelesen, weil das Statussymbol
  seine eigene Beschriftung trug; das Symbol ist im Hinweis jetzt dekorativ.
- Playwrights Firefox stürzt ab, wenn ein Skript nach einer Eingabeaktion
  `ariaLabelledByElements` liest; axe tut das beim versteckten Button der
  Ablagefläche. Die App liest diese Eigenschaften nicht. Der axe-Test entfernt
  sie in Firefox, axe liest dann das Attribut.

### Offen

- Abnahme durch den Projektinhaber mit eigenen Vault-Ausgaben, dabei Ordner in
  Chromium, Firefox und Safari ablegen.
- Das Haupt-Bundle hat unkomprimiert 546 KB. Ob die Parser-Bibliotheken aus S3
  in einen eigenen Chunk gehören, entscheidet die Planung von S3.
- Namen, Laufzeit und Details der Objekte, Graph und Detailansicht: S3 bis S5.
