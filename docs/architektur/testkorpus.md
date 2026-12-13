# Testkorpus

Stand: 13.12.2026 · abgestimmt; Nachträge bis Sprint 9

Der Korpus ist die gemeinsame Grundlage für Unit-, Korpus- und E2E-Tests. Er
enthält echte Ausgaben der Referenzquellen und absichtlich fehlerhafte Fälle.

## 1. Ziele

- Jeder Befundcode hat mindestens einen Fall; ein Test erzwingt das.
- Jede Must-Eingabeform aus den Anforderungen hat mindestens einen Fall.
- Tests sind deterministisch: fester Prüfzeitpunkt je Fall, keine Netzwerkzugriffe.
- Keine echten Geheimnisse und keine internen Namen im Repository.

## 2. Aufbau

```
corpus/
├── README.md               Regeln, Aufbau, Anleitung zum Ergänzen
├── case.schema.json        Schema der case.json
├── keys/                   feste Testschlüssel für alle Generatoren
├── smoke/                  Minimalfälle für den Runner selbst
├── vault/                  echte Ausgaben eines Vault-Dev-Servers
├── letsencrypt/            certbot-Layout gegen Pebble
├── idm/                    Formate von Red Hat IdM/FreeIPA
├── formats/                Kodierungsvarianten und Reparaturfälle
├── algorithms/             je Algorithmus eine Chain Root → Intermediate → Leaf
├── broken/                 absichtlich fehlerhafte Fälle, je Befund mindestens einer
├── perf/                   Bundle mit 50 Zertifikaten für den Leistungstest
└── local/                  (per .gitignore ausgeschlossen) eigene echte Ausgaben
```

Jeder Fall ist ein Ordner mit den Eingabedateien und einer `case.json`:

```json
{
  "description": "Vault pki/issue via API, with data wrapper, intermediate mount, EC key",
  "inputs": ["response.json"],
  "validationTime": "2027-01-01T00:00:00Z",
  "generator": "tools/corpus-gen/vault/issue.sh",
  "expect": {
    "containers": ["vault-json"],
    "objects": { "certificate": 3, "csr": 0, "privateKey": 1 },
    "paths": [["leaf", "intermediate", "root"]],
    "findings": [
      { "code": "INPUT.PRIVATE_KEY", "ref": "response.json" }
    ]
  },
  "aliases": { "leaf": "sha256:…", "intermediate": "sha256:…", "root": "sha256:…" }
}
```

- `case.json` und `corpus/README.md` sind englisch, wie aller Code (siehe
  [Konventionen](../README.md#konventionen)).
- `findings` ist die **vollständige** erwartete Menge. Ein zusätzlicher Befund
  lässt den Test scheitern; so fallen Regressionen und Fehlalarme auf.
- `aliases` macht Pfade und Verweise lesbar, ohne Fingerprints im Test zu
  wiederholen. Seit Sprint 6 bekommen auch CSRs und Keys Aliase (`csr`,
  `csr-2`, `key`, `key-2`); `crosscheck` vergibt sie, Keys mit der ID
  `key:<SPKI-SHA-256>` oder `key:<Eingabe>-<n>`. Seit Sprint 4 hat jeder Fall mit Zertifikaten `aliases` und
  `paths`; `missing` steht in einem Pfad für den Platzhalter eines fehlenden
  Ausstellers. Ein Befund an einer Kante heißt `child->issuer`
  (`leaf->intermediate`).
- `paths` ist die vollständige Menge aller Pfade je Start, ohne Reihenfolge.
  `preferred` (optional) nennt für Fälle mit mehreren Pfaden den bevorzugten
  je Start (S-04-11).
- `edges` (seit Sprint 4) hält je geprüfter Kante fest, was
  `openssl verify -partial_chain -no_check_time` mit genau diesem Aussteller
  sagt. Der Korpus-Test verlangt: `ok` → eigene Prüfung gültig oder nicht
  prüfbar; `certificate signature failure` → ungültig; jede andere Meldung
  (OpenSSL lehnt Kanten mit falschem Namen oder AKI ab, bevor es die Signatur
  prüft) → der Fall erwartet `CHAIN.KEY_ID_MISMATCH` oder
  `CHAIN.NAME_MISMATCH` an dieser Kante.
- `certificates` (seit Sprint 3) hält für jedes Zertifikat fest, was OpenSSL
  daraus liest: SHA-1, SHA-256, Seriennummer, Subject und Issuer
  (`-nameopt RFC2253,-esc_msb`), SANs, `notBefore` und `notAfter`; zugeordnet
  über den SHA-256-Fingerprint, die OpenSSL-Version steht unter `openssl`. Der
  Korpus-Test verlangt die Werte für jedes gelesene Zertifikat und vergleicht sie
  mit dem eigenen Parser (S-03-9). Ist eine Erweiterung laut Parser unlesbar,
  entfallen ihre Werte im Vergleich; OpenSSL gibt für ein kaputtes SAN Unsinn aus.
- `fragments` (seit Sprint 2) ist die vollständige Liste der erwarteten
  Fragmente mit Typ, Vault-Rolle (`role`) und Reparaturen (`repairs`). `ref`
  nennt die Fundstelle: `chain.pem:pem[1]` (zweiter PEM-Block),
  `response.json:data.ca_chain[0]` (JSON-Pfad), `response.json:data.certificate#1`
  (zweiter Block in einem JSON-String), `chain.p7b/p7[0]` (erstes Zertifikat im
  PKCS#7), `leaf.der` (ganze Datei).
- `precautionary` (seit Sprint 9, optional) schaltet die vorsorgliche Prüfung
  ein (S-09-3); ohne das Feld ist sie aus.
- Erwartet werden Codes und Zählungen, keine übersetzten Texte.

## 3. Inhalte je Ordner

| Ordner | Inhalt | Herkunft |
| --- | --- | --- |
| `vault/` | alle Ausgaben aus dem Abnahmeumfang (3.1), je Ausgabe ein Fall `v<n>-<thema>` (22 Fälle) | Vault-Dev-Server im Container, der Generator ruft CLI und API auf und speichert die Ausgaben unverändert; V9 kopiert er per Playwright aus der Weboberfläche |
| `letsencrypt/` | `cert.pem`, `chain.pem`, `fullchain.pem`, `privkey.pem` im certbot-Layout | certbot gegen Pebble (ACME-Testserver von Let’s Encrypt) im Container; keine echten LE-Chains (S-03-1) |
| `idm/` | `ipa cert-show`-Ausgabe (Base64-DER hinter `Certificate:`), certmonger-PEM mit CA und Key | synthetisch aus einer eigenen Test-CA (`src/idm.ts`); echte Beispiele nur, wenn bereinigt (U6) |
| `formats/` | (27 Fälle) CRLF, `\n`-Escapes, PEM ohne Umbrüche, Leerzeichen, UTF-16 mit BOM, Ausgabe von `openssl x509 -text` und `openssl s_client -showcerts`, „Bag Attributes“, gemischte Blöcke, Base64 ohne Header, reines DER; PKCS#7 als DER-`.p7b`, als PEM mit den Labels `PKCS7` und `CMS`, falsch gelabelt als `CERTIFICATE`, mit enthaltener CRL; seit Sprint 7 `names-csr-config` (eigenes Attribut, mehrwertiger RDN, Sonderzeichen, SANs aller Arten mit `directoryName`, `otherName` und Registered ID; `src/analysis.ts`) | Generator; PKCS#7 zusätzlich per `openssl crl2pkcs7 -nocrl` |
| `algorithms/` | (13 Fälle) RSA 2048/3072/4096 mit PKCS#1 v1.5, RSA-PSS, ECDSA P-256/384/521, Ed25519 je als Root → Intermediate → Leaf mit CSR und dem Leaf-Key in jedem passenden Format, SEC1 auch ohne Public Key; Ed448, brainpoolP256r1 und DSA (`foreign`, `SIG.UNSUPPORTED`); ein `id-RSASSA-PSS`-Key mit Parametern (`src/parsing.ts`). Seit Sprint 4: `cross-signed` (Intermediate von zwei Roots, zwei Pfade) und `rsa-sizes` (Root RSA 8192 → Intermediate RSA 1024 → Leaf) (`src/analysis.ts`); seit Sprint 5 `four-paths` (ein Intermediate-Key von vier Roots beglaubigt, vier Pfade) | Generator |
| `broken/` | seit Sprint 3: unlesbare Erweiterung, unlesbare Struktur, abgelaufen, noch nicht gültig, läuft bald ab (`src/parsing.ts`). Seit Sprint 4 (`src/analysis.ts`): falsche Signatur, falsche Selbstsignatur, AKI ≠ SKI, Namen passen nicht, Kodierung PrintableString vs. UTF8String, falsche Reihenfolge, fremdes Zertifikat im Bundle, Zyklus, CSR mit kaputter Signatur, Vault-Antwort nach CA-Rotation (`issuing_ca` passt nicht), Key-Rollover mit Link-Zertifikat; seit Sprint 6 `csr-mismatch` (Fall aus Mockup 07: SAN fehlt, OU entfernt, Client Auth ergänzt, mit Key), `csr-key-differs` (genau ein CSR und ein Leaf mit verschiedenen Keys) und `key-unmatched` (Key ohne Zertifikat); seit Sprint 5 `depth-limit` (zwölf Zertifikate in einer Linie, der Pfad endet nach zehn; die zwei obersten liegen in `top.pem`, damit die Bundle-Regel sie nicht beurteilt). | Generator |
| `perf/` | `fifty-certificates`: 50 Zertifikate in fünf Chains mit je vier Ebenen (`src/analysis.ts`) | Generator |

### 3.1 Vault-Abnahmeumfang

Das MVP ist fertig, wenn alle diese Fälle grün sind und die eigenen Ausgaben in
`corpus/local/` die Mindesterwartung erfüllen (Entscheidung U6). Aufbau im
Dev-Server: Root-Mount `pki`, Intermediate-Mount `pki_int`, je eine Rolle für
RSA, EC und Ed25519.

| # | Ausgabe | Varianten |
| --- | --- | --- |
| V1 | `vault write pki_int/issue/<rolle>` mit `-format=json` | RSA, EC, Ed25519; zusätzlich ein Leaf direkt aus dem Root-Mount |
| V2 | dasselbe in der Standardausgabe als Tabelle | RSA, EC |
| V3 | einzelne Felder per `-field=certificate`, `-field=issuing_ca`, `-field=ca_chain`, `-field=private_key` | RSA |
| V4 | `format=der` und `format=pem_bundle` | je als JSON; `pem_bundle` auch als Tabelle |
| V5 | `vault write pki_int/sign/<rolle> csr=@…` | RSA, EC, Ed25519; dazu der eingereichte CSR und der passende Key |
| V6 | API-Antworten per curl, mit `data`-Hülle | `issue` und `sign` |
| V7 | `vault read pki_int/cert/<serial>` und `pki_int/cert/ca_chain` | JSON und Tabelle |
| V8 | CSR aus `pki_int/intermediate/generate/internal`, Ergebnis von `pki/root/sign-intermediate` | JSON |
| V9 | Kopie aus der Vault-Weboberfläche | Zertifikat und CA-Chain über die Kopier-Schaltflächen, per Playwright aus dem Dev-Server |

**Vault-Version:** 2.2.2, wie im Arbeitsalltag. Das Docker-Setup pinnt
`hashicorp/vault:2.2.2@sha256:dfa48c2fa2b0099ccb47681ec5c4804bf5aec9d6879ecfee07ad4b92a5427ad6`;
die Version steht in jeder `case.json`.

### 3.2 Beobachtungen an Vault 2.2.2

Am 07.12.2026 mit einer lokalen Dev-Instanz erhoben (V1 bis V8, alle Key-Typen).

| Beobachtung | Folge für die App |
| --- | --- |
| CLI mit `-format=json` und API liefern dieselbe Struktur, beide mit `data`-Hülle (dazu `request_id`, `lease_id`, `warnings`; die API zusätzlich `auth`, `wrap_info`). Ohne Hülle entsteht JSON erst, wenn man `.data` herausschneidet, z. B. mit `jq .data` | beide Formen erkennen; die Hülle ist der Normalfall |
| `ca_chain` ist bei `issue` und `sign` ein Array, bei `read pki_int/cert/ca_chain` ein einzelner String mit mehreren PEM-Blöcken | JSON-Walker behandelt Strings und Arrays gleich |
| `ca_chain` enthält `issuing_ca` noch einmal und auf dem Intermediate-Mount auch die Root. Bei `root/sign-intermediate` enthält es sogar das gerade ausgestellte Zertifikat selbst | dasselbe Zertifikat in mehreren Feldern ist normal und kein Befund (Regel der Sequenz) |
| `format=pem_bundle`: `certificate` enthält Key, Leaf, Intermediate und Root in dieser Reihenfolge; `private_key`, `issuing_ca` und `ca_chain` stehen zusätzlich da | Reihenfolge Leaf → Root ist korrekt, kein `CHAIN.ORDER`; Key-Warnung je Fundstelle nur einmal |
| `format=der`: alle Felder als Base64-DER ohne Header, auch `ca_chain` und der Private Key | Base64-Erkennung auch für Keys |
| Key-Formate: RSA als `RSA PRIVATE KEY` (PKCS#1), EC als `EC PRIVATE KEY` (SEC1), Ed25519 als `PRIVATE KEY` (PKCS#8) | alle drei Must-Formate kommen aus Vault selbst |
| Tabelle und `-field=ca_chain` geben Listen im Go-Format aus: `[` direkt vor dem ersten `-----BEGIN`, END und nächstes BEGIN in **einer** Zeile mit Leerzeichen dazwischen, `]` direkt nach dem letzten `-----END` | PEM-Scanner muss das lesen; strenge PEM-Parser scheitern hier. Bekannte Vault-Form, keine Reparatur, also kein `INPUT.REPAIRED` |
| Tabelle: Die erste PEM-Zeile steht in derselben Zeile wie der Feldname, die Base64-Zeilen danach ohne Einrückung; die Breite der Schlüsselspalte hängt vom längsten Feldnamen ab | Vault-Adapter erkennt die Spalten über die Kopfzeilen `Key`/`Value` und `---`/`-----`, nicht über feste Breiten |
| `-field=…` endet ohne abschließenden Zeilenumbruch | tolerieren, kein Befund |
| Metadaten `serial_number` und `authority_key_id` (hex mit Doppelpunkten), `expiration` (Unix-Zeit) | im MVP keine Gegenprobe (S-02-10); offen als U12 vor v1 |
| `read pki_int/cert/<serial>` liefert nur `certificate`, `authority_key_id` und die Felder zur Sperrung (`revocation_time`, `revocation_reason`, `revocation_time_rfc3339`), ohne `serial_number`, `expiration` oder `issuing_ca` | der Adapter erkennt Vault auch an `authority_key_id` und `revocation_time` |
| Warnungen stehen im JSON unter `warnings`, z. B. bei `sign` mit `common_name` und `use_csr_common_name` oder bei Intermediate-Mounts ohne AIA-URLs (V8). Die CLI schreibt sie in der Tabellenform nach stderr; eine Kopie aus dem Terminal hat sie über der Tabelle | der Adapter findet die Kopfzeilen der Tabelle auch nach fremdem Text; ein Unit-Test belegt das |
| `ca_chain` enthält, was beim Import des Intermediates (`set-signed`) mitkam. Der Generator importiert wie das Tutorial von HashiCorp Intermediate und Root; ohne Root endet jede `ca_chain` beim Intermediate | eine `ca_chain` ohne Root ist kein Eingabefehler; was dann fehlt, zeigt die Pfadsuche (S4) |
| Weboberfläche: „Copy“ beim Zertifikat liefert den PEM-Block, „CA Chain“ beim Issuer Intermediate und Root als PEM-Blöcke mit einer Leerzeile dazwischen | V9 liest sich wie eine PEM-Datei, ohne Reparatur |

| `sign` (V5): Vault übernimmt den CN des CSR zusätzlich als DNS-SAN und setzt Key Usage und Extended Key Usage nach der Rolle, auch wenn der CSR sie nicht beantragt | die V5-Fälle erwarten `MATCH.SAN_ADDED` und zweimal `MATCH.EXTENSION_CHANGED` (Hinweise), seit Sprint 6 |
| `-field=…` (V3): jeder Aufruf stellt neu aus; `-field=private_key` gehört also nicht zu `-field=certificate` | der Fall erwartet `MATCH.KEY_UNMATCHED`; genau diese Falle soll die App zeigen |

Die Ausgaben liegen seit Sprint 2 unter `corpus/vault/`; der Generator erzeugt
sie reproduzierbar neu.

## 4. Erzeugung

Unter `tools/corpus-gen/`:

- **Generatoren in TypeScript** (Node, `@peculiar/x509` und `node:crypto`):
  `formats/` (`pnpm --filter @pki-inspector/corpus-gen formats`, Sprint 2), die
  Parser-Fälle (`parsing`), `idm/` (`idm`), die Analyse-Fälle und `perf/`
  (`analysis [Fall …]`, Sprint 4). Sie brauchen volle Kontrolle über die Bytes: TBS nach dem Signieren
  ändern, Namen mit anderem String-Typ kodieren, ein Bit der Signatur kippen, AKI
  absichtlich falsch setzen.
- **Vault:** `tools/corpus-gen/vault/compose.yaml` startet den gepinnten
  Dev-Server, `tools/corpus-gen/src/vault.ts` (`pnpm --filter
  @pki-inspector/corpus-gen vault`) legt Root- und Intermediate-Mount an und ruft
  die Ausgaben V1 bis V8 per CLI und API ab. Die Ausgaben werden unverändert
  gespeichert, auch die Tabellenform, damit das echte Vault-Format getestet wird.
  Die TTL ist lang, damit der Prüfzeitpunkt im Gültigkeitsfenster liegt. V9
  kopiert Playwright über die Kopier-Schaltflächen der Weboberfläche desselben
  Servers. Jeder Lauf erzeugt alle Vault-Fälle neu, samt `case.json`.
- **Parser-Fälle** (`src/parsing.ts`, Sprint 3): ein kleiner Baukasten
  (`src/x509build.ts`) kodiert TBS und Namen selbst und signiert mit
  `node:crypto`. So entstehen jeder String-Typ, Steuer- und Bidi-Zeichen,
  kaputte Erweiterungen und Algorithmen außerhalb von WebCrypto (Ed448,
  Brainpool, DSA) mit echten Signaturen. Root- und Intermediate-Keys entstehen
  je Lauf und werden nicht gespeichert; Leaf-Keys sind die festen Testschlüssel.
  Namensfälle liegen unter `formats/names-*`.
- **IdM** (`src/idm.ts`): eigene Test-CA, daraus `ipa cert-show` und certmonger.
- **Let’s Encrypt** (`src/letsencrypt.ts`): `tools/corpus-gen/letsencrypt/compose.yaml`
  startet Pebble 2 und certbot 5.10.0, beide per Digest gepinnt. Pebble nimmt jede
  Challenge an (`PEBBLE_VA_ALWAYS_VALID`), ein Challenge-Testserver und Ports
  nach außen entfallen. certbot holt im Modus `standalone` je ein RSA- und ein
  ECDSA-Zertifikat. Die Laufzeit bestimmt Pebble; der Prüfzeitpunkt der Fälle
  liegt einen Tag nach der Ausstellung.
- **Abgleich mit OpenSSL** (`src/crosscheck.ts`, `pnpm --filter
  @pki-inspector/corpus-gen crosscheck [Fall …]`): schreibt `expect.certificates`.
  Das DER liefert die Erkennung, jeder Wert kommt aus OpenSSL. Nach jedem
  Generatorlauf auszuführen. In OpenSSL 4.1.1 verändert `-ext` im selben Aufruf
  den ausgegebenen Fingerprint; die SANs kommen deshalb aus einem eigenen Aufruf.
- **Struktur und Gegenprobe** (Sprint 4): `crosscheck` schreibt auch
  `aliases`, `paths` und `edges`. Die beabsichtigte Struktur steht für alle
  Generatoren an einer Stelle, in `src/structure.ts`: eine Tabelle nach Subject
  nennt Alias, beabsichtigte Aussteller und CA-Eigenschaft. Sie liest nie das
  Issuer-Feld, damit der Korpus-Test den Namens- und Key-Abgleich der Engine
  gegen die Absicht prüft. Daraus folgen auch die strukturellen Befunde
  `CHAIN.ISSUER_MISSING`, `CHAIN.ROOT_MISSING` und `CHAIN.MULTIPLE_PATHS`.
  Abweichend von S-04-9 schreibt also nicht jeder Generator seine Pfade selbst;
  die Tabelle hält die Vault-, Let’s-Encrypt- und Formatfälle frei von
  doppelter Logik. Nur `src/analysis.ts`, dessen Fälle die Struktur absichtlich
  brechen, bringt eigene `aliases`, `paths`, `preferred` und benannte Kanten
  mit. Für jede Kante eines Pfads (und jede benannte) ruft `crosscheck`
  `openssl verify` mit genau diesem Aussteller auf. So ist belegt, dass ein
  Fehler wirklich im Zertifikat steckt und nicht im eigenen Parser.

- **Algorithmus-Befunde an Zertifikaten** (Sprint 9,
  `src/algorithm-findings.ts`): `writeCase` leitet `ALG.CA_KEY_P256_DISTRUST`
  und `ALG.RSA_KEY_TOO_SMALL` für jedes Zertifikat der Eingaben mit
  `node:crypto` ab, also unabhängig vom Parser der Engine, und schreibt sie in
  `expect.findings`. So behält ein späterer Lauf eines Generators sie. CSRs,
  Keys und die vorsorglichen Befunde nennt der Fall selbst. Die neuen Fälle
  `algorithms/sha1-signature`, `algorithms/precautionary` und
  `algorithms/p256-ca-dates` stammen aus `src/analysis.ts`; SHA-1-Signaturen
  erzeugt der Baukasten mit `signer(key, { hash: "sha1" })`.

- **ML-DSA** (Sprint 10, S-10-5): `src/analysis.ts` signiert mit
  `node:crypto` (unabhängig von `@noble/post-quantum` in der Engine) und lässt
  das lokale OpenSSL (3.5 oder neuer) die Key-Formate schreiben:
  `algorithms/ml-dsa-44`, `-65` und `-87` (Root, Intermediate, Leaf, CSR,
  Leaf-Key mit Seed, erweitertem Key und beidem), `algorithms/ml-dsa-mixed`
  (ML-DSA unter ECDSA und umgekehrt), `broken/ml-dsa-signature-invalid` und
  `broken/ml-dsa-key-inconsistent`. Die CSR-Gegenprobe überspringt
  `openssl req -verify` für ML-DSA, wenn das OpenSSL ML-DSA nicht kennt (CI:
  Ubuntu 24.04 mit OpenSSL 3.0); lokal prüft OpenSSL 4.1 sie.

Die erzeugten Dateien werden committet. ECDSA-Signaturen sind zufällig, ein
erneuter Lauf erzeugt also andere Bytes; die CI erzeugt den Korpus deshalb nicht
neu, sondern testet gegen den committeten Stand. Der Generator bleibt jederzeit
lauffähig, um Fälle zu ergänzen.

**Gültigkeitszeiträume:** feste Daten, z. B. 2025 bis 2045 für gültige
Zertifikate und klar vergangene Zeiträume für abgelaufene. Jeder Fall nennt
seinen Prüfzeitpunkt.

## 5. Testarten auf dem Korpus

| Test | Ort | Prüft |
| --- | --- | --- |
| Korpus-Test | `packages/core/test` | jeden Fall gegen `case.json`: Behälter, Fragmente, Objekte, Werte jedes Zertifikats gegen OpenSSL, Pfade und bevorzugter Pfad, Urteil je Kante gegen `openssl verify`, vollständige Befundmenge |
| Katalog-Abdeckung | `packages/core/test` | jeder Code aus dem Befundkatalog kommt in mindestens einem `expect.findings` vor |
| Leistung | `packages/core/test` | `perf/` wird in unter 1 s analysiert (Node; 3 s auf CI-Runnern, S-04-15) |
| Chain | `apps/web/src/features/chain` (Browser-Modus) | jeden Fall mit Pfaden: Rückgrat aus `chainView` = bevorzugter Pfad, Zweige = übrige Pfade je Start (seit Sprint 5). Die Eingaben lädt der Test über `import.meta.glob` mit der Abfrage `?bytes` (Plugin in `vitest.config.ts`), damit auch DER unverändert ankommt |
| CSR aus Zertifikat | `packages/core/test/csr.test.ts` | Rundlauf für jedes Zertifikat mit passendem Key im selben Fall: der erzeugte CSR besteht die eigene Signaturprüfung, hat dasselbe Subject (Bytes) und gleicht das Zertifikat ohne Befund ab; `.cnf` für jedes Zertifikat (seit Sprint 7) |
| Gegenprobe CSR | `tools/corpus-gen/src/csr-openssl.test.ts` | `openssl req -verify` für jeden im Kern signierten CSR; `openssl req -new -config` mit jeder erzeugten `.cnf` und einem Test-Key, Subject, SANs, Key Usage, Extended Key Usage und Basic Constraints wie im Zertifikat. Werte über OpenSSLs Obergrenzen (`names-long`) scheitern erwartet mit „string too long“. Läuft im Job `unit` mit dem OpenSSL des Runners |
| Algorithmus-Befunde | `tools/corpus-gen/src/algorithm-findings.test.ts` | für jeden erzeugten Fall: was `node:crypto` an P-256-CAs und RSA unter 2048 Bit findet, ist genau das, was der Fall für Zertifikate erwartet (seit Sprint 9) |
| Keine Key-Bytes | `packages/core/test/key-bytes.test.ts` | für jeden Fall mit lesbarem Private Key: der serialisierte Snapshot enthält weder das DER noch die geheimen Werte des Keys (Hex, Base64, Base64url); seit Sprint 6 (S-06-11). Ein E2E-Test prüft dasselbe für den DOM |
| Lokaler Korpus | `packages/core/test` | Fälle in `corpus/local/` ohne `case.json` mit Mindesterwartung: kein `INPUT.UNREADABLE`, kein `INPUT.UNRECOGNIZED`, jedes Zertifikat liegt auf einem Pfad |
| E2E | `apps/web/e2e` | einige Fälle durch die echte Oberfläche in Chromium, Firefox und WebKit; seit Sprint 4 jede MVP-Signatur, `rsa-sizes`, die Vault-Rotation und die Zeit für `perf/` bis zur Anzeige; seit Sprint 5 die Chain der Vault-Rotation und des Cross-Zertifikats und ihre Bedienung per Tastatur |

## 6. Sicherheit

- Private Keys im Korpus sind ausschließlich für den Korpus erzeugte
  Testschlüssel. Der Korpus-README sagt das deutlich.
- Das Secret Scanning von GitHub würde die Testschlüssel melden. Eine Ausnahme
  gilt nur für die Korpusordner (`.github/secret_scanning.yml`, `paths-ignore`)
  und ist dort begründet. Sprint 1 prüft, ob die Ausnahme auch für Push
  Protection greift.
- Echte Ausgaben aus dem Arbeitsalltag gehören nach `corpus/local/` und werden
  nie committet. Das ist auch der Weg, das MVP-Abnahmekriterium mit echten
  Vault-Ausgaben zu prüfen (U6).
