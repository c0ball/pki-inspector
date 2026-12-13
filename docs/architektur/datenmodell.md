# Datenmodell

Stand: 13.12.2026 · abgestimmt; Nachträge aus Sprint 9

Das Modell hat vier Schichten; jede verweist nur auf die darunter.

```
Befunde ────► verweisen auf Objekte, Kanten, Fragmente oder Eingaben
   │
Graph ──────► Knoten (Objekte, Platzhalter) und Kanten mit Prüfstatus
   │
Objekte ────► dedupliziert über Fingerprint, mit allen Fundstellen
   │
Eingaben ───► Fragmente mit Fundstelle, Reparaturen und Lesefehlern
```

Die Typskizzen zeigen Felder und Beziehungen, nicht die endgültige API. Alles ist
per structured clone übertragbar (keine Klassen, Bytes als `Uint8Array`), damit
der Snapshot ohne Umwandlung aus dem Worker kommt.

## 1. Eingaben und Herkunft

```ts
interface RawInput {                // nur im Worker
  id: InputId;
  name: string;                     // Dateiname oder „Eingefügter Text 2“
  kind: 'file' | 'paste';
  bytes: Uint8Array;
}

interface InputInfo {               // im Snapshot
  id: InputId;
  name: string;
  kind: 'file' | 'paste';
  byteLength: number;
  container: 'pem' | 'der' | 'base64' | 'json' | 'vault-json' | 'vault-table' | 'ipa' | 'pkcs7' | 'unknown';
  fragments: FragmentId[];
}

interface Fragment {
  id: FragmentId;
  inputId: InputId;
  location: Location;
  encoding: 'pem' | 'der' | 'base64';
  detectedType: ObjectKind | 'pkcs7' | 'pkcs12' | 'crl' | 'public-key' | 'unknown';
  repairs: Repair[];                // nur Eingriffe in den Block, siehe unten
  sequence?: { id: SequenceId; index: number };   // Position in einem Bundle
  result:
    | { ok: true; objectId: ObjectId }
    | { ok: true; children: FragmentId[] }   // Behälter, z. B. PKCS#7
    | { ok: false; reason: ReasonCode; detail?: string };
}

type Location =
  | { kind: 'whole' }
  | { kind: 'pem-block'; index: number; lineStart: number; lineEnd: number; label: string;
      vaultRole?: VaultRole }                                     // auch Vault-Tabellenausgabe
  | { kind: 'json'; path: string; vaultRole?: VaultRole }        // 'data.ca_chain[1]'
  | { kind: 'json-pem-block'; path: string; index: number; label: string;
      vaultRole?: VaultRole }                                     // pem_bundle, ca_chain als String
  | { kind: 'text-line'; line: number; label: string }            // 'Certificate:' von ipa cert-show
  | { kind: 'pkcs7-entry'; parent: FragmentId; index: number };   // Zertifikat in PKCS#7

type VaultRole = 'certificate' | 'issuing_ca' | 'ca_chain' | 'private_key' | 'csr';

interface Repair {                  // S-02-9
  kind: 'escaped-newlines' | 'missing-line-breaks' | 'whitespace' | 'line-length' | 'padding';
}

type ReasonCode =                   // Grund, warum ein Fragment kein Objekt wurde
  | 'binary-unknown' | 'pem-label-unknown' | 'openssh-key'     // INPUT.UNRECOGNIZED
  | 'json-without-pki' | 'text-without-pki' | 'der-unknown'
  | 'base64-invalid' | 'pem-end-missing'                        // INPUT.UNREADABLE
  | 'der-truncated' | 'der-invalid'
  | 'key-inconsistent'                // ML-DSA: Seed und erweiterter Key passen nicht (S-10-3)
  | 'not-yet-supported' | 'encrypted' | 'limit-exceeded';
```

- **Reparaturen:** nur Eingriffe in den Block selbst. CRLF, Text um die Blöcke
  und das Listenformat der Vault-CLI sind keine Reparatur; die Fundstelle hält
  sie fest. Ein Fragment kann mehrere Reparaturen tragen.
- **Gründe:** Die Codes von `INPUT.UNRECOGNIZED` und `INPUT.UNREADABLE` stehen
  auch als Parameter `reason` im Befund (siehe [Befundkatalog](befundkatalog.md#parameter)).

- **Sequenz:** die geordnete Reihe von Fragmenten aus einem Behälter, also einer
  PEM-Datei, einem `ca_chain`-Array oder einem `pem_bundle`-Feld. Nur innerhalb
  einer Sequenz sind Reihenfolge und Duplikate ein Befund. Wenn `issuing_ca` und
  `ca_chain` dasselbe Zertifikat enthalten, ist das kein Befund.
- **PKCS#7:** Die Zertifikate stehen dort in einer ungeordneten Menge (SET). Ein
  PKCS#7 bildet deshalb eine Sequenz ohne Reihenfolge: Duplikate werden gemeldet,
  die Reihenfolge nicht.
- **Erkennungs-Zusammenfassung** („Vault-JSON: 1 Zertifikat, 2 CA-Zertifikate,
  1 Private Key“): wird aus `InputInfo` und den Fragmenten abgeleitet, nicht
  gespeichert.

## 2. Objekte

```ts
type PkiObject = CertificateObject | CsrObject | PrivateKeyObject;   // v2: CrlObject
type InventoryObject = PkiObject | UnreadableObject;

interface UnreadableObject extends ObjectBase {   // DER gültig, Struktur nicht lesbar (S-03-11)
  kind: 'certificate' | 'csr';
  parseError: { reason: 'der-invalid' | 'structure-invalid'; detail: string };
}

interface ObjectBase {
  id: ObjectId;                     // siehe 2.5
  kind: 'certificate' | 'csr' | 'private-key';
  der: Uint8Array;                  // bei Private Keys leer, Bytes nur im Key-Tresor
  occurrences: FragmentId[];        // alle Fundstellen desselben Objekts
  parseIssues: ParseIssue[];        // Stufe 2 teilweise gescheitert, Erweiterung unlesbar …
}
```

### 2.1 Zertifikat

```ts
interface CertificateObject extends ObjectBase {
  kind: 'certificate';
  version: number;
  serial: { hex: string; decimal: string };
  signatureAlgorithm: AlgorithmInfo;          // OID, Name, Hash, PSS-Parameter
  issuer: NameInfo;
  subject: NameInfo;
  validity: { notBefore: string; notAfter: string };     // ISO 8601
  publicKey: PublicKeyInfo;
  extensions: ExtensionInfo[];
  fingerprints: { sha1: string; sha256: string };
  signed: SignedParts;                        // Lage der signierten Daten im DER (Sprint 4)
  summary: {                                  // abgeleitet, für Graph und Regeln
    isCA: boolean | null;                     // null: Basic Constraints fehlt
    pathLen: number | null;
    keyUsage: string[] | null;
    extKeyUsage: string[] | null;
    subjectAltNames: GeneralName[];
    ski: string | null;
    aki: { keyId: string | null; issuer?: GeneralName[]; serial?: string } | null;
    aiaCaIssuers: string[];
    selfIssued: boolean;                      // Issuer = Subject, ohne Signaturprüfung
  };
}
```

### 2.2 CSR

```ts
interface CsrObject extends ObjectBase {
  kind: 'csr';
  version: number;
  subject: NameInfo;
  publicKey: PublicKeyInfo;
  signatureAlgorithm: AlgorithmInfo;
  requestedExtensions: ExtensionInfo[];       // aus dem Attribut extensionRequest
  attributes: { oid: string; value?: string; masked?: true }[];  // challengePassword nur „vorhanden“
  summary: {
    isCA: boolean | null;                     // beantragtes Basic Constraints, seit Sprint 9
    subjectAltNames: GeneralName[]; keyUsage: string[] | null; extKeyUsage: string[] | null;
  };
}
```

### 2.3 Private Key

```ts
interface PrivateKeyObject extends ObjectBase {   // im Snapshot, ohne geheime Bytes
  kind: 'private-key';
  format: 'pkcs1' | 'pkcs8' | 'sec1' | 'pkcs8-encrypted' | 'pem-encrypted';
  algorithm: KeyAlgorithm;                    // 'rsa' | 'ec' | 'ed25519' | 'ed448' | 'dsa' | 'ml-dsa' | 'unknown'
  params: { bits?: number; curve?: string };
  publicKey: PublicKeyInfo | null;            // enthalten oder abgeleitet
  publicKeySource: 'embedded' | 'derived' | 'probe-only' | 'unavailable';
  importable: boolean | null;                 // als CryptoKey importiert; null: nicht versucht (S-03-4)
}

interface KeyVaultEntry {                     // nur im Worker, nie im Snapshot
  objectId: ObjectId;
  pkcs8: Uint8Array;
  cryptoKey?: CryptoKey;                      // nicht extrahierbar importiert
}
```

`publicKeySource`: `embedded`, wenn der Key den Public Key enthält (RSA immer,
EC und Ed25519 oft); `derived`, wenn der Worker ihn mit `@noble/curves` aus dem
Private Key berechnet hat (EC auf P-256, P-384, P-521 und Ed25519, S-03-3);
`probe-only` für andere Kurven, bei denen nur die Signatur-Probe hilft;
`unavailable` bei verschlüsselten Keys. Für den Import baut der Worker ein
PKCS#8 mit Public Key, das auch WebKit importiert (R1). Versucht wird der Import
für RSA, ECDSA auf den drei NIST-Kurven und Ed25519.

### 2.4 Gemeinsame Bausteine

```ts
interface PublicKeyInfo {
  algorithm: KeyAlgorithm;
  oid: string;
  rsa?: { bits: number; exponent: string };
  ec?: { curve: string };                     // 'P-256', 'P-384', 'P-521', 'brainpoolP256r1' …, sonst OID
  pss?: { hash: string; mgfHash: string; saltLength: number };   // Schlüssel id-RSASSA-PSS
  spkiSha256: string;                         // Identität des Keys über alle Objekte hinweg
  keyIdSha1: string;                          // SHA-1 des subjectPublicKey (RFC 5280, 4.2.1.2, Methode 1)
}

interface NameInfo {
  der: Uint8Array;
  display: string;                            // RFC 4514, wie OpenSSL mit -nameopt RFC2253
  normalized: string;                         // Vergleichsform nach RFC 5280, 7.1 (S-04-3, R2)
  rdns: {                                     // in Kodierreihenfolge (C zuerst)
    type: string;                             // OID
    shortName?: string;                       // CN, O, OU …
    value: string;
    stringType: 'PrintableString' | 'UTF8String' | 'IA5String' | 'TeletexString' | 'BMPString'
      | 'UniversalString' | 'VisibleString' | 'other';   // other: Wert als #hex
    encoded?: string;                         // Hex der Kodierung, nur ohne shortName (Sprint 7):
                                              // `display` zeigt solche Typen als `1.2.3=#0C05…` (RFC 4514, 2.4)
  }[][];
}

interface ExtensionInfo {
  oid: string;
  critical: boolean;
  der: Uint8Array;
  parsed: ParsedExtension | null;             // typisierte Union je bekannter Erweiterung
  error?: 'der-invalid' | 'structure-invalid';   // nur bei bekannten, unlesbaren Erweiterungen
}

type ParsedExtension =                        // S-03-13, Details in packages/core/src/model/objects.ts
  | { kind: 'basicConstraints'; ca: boolean; pathLen: number | null }
  | { kind: 'keyUsage'; usages: KeyUsageBit[] }
  | { kind: 'extKeyUsage'; purposes: string[] }
  | { kind: 'subjectAltName' | 'issuerAltName'; names: GeneralName[] }
  | { kind: 'subjectKeyIdentifier'; keyId: string }
  | { kind: 'authorityKeyIdentifier'; keyId: string | null; issuer: GeneralName[]; serial: string | null }
  | { kind: 'certificatePolicies' | 'policyMappings' | 'policyConstraints' | 'inhibitAnyPolicy' … }
  | { kind: 'nameConstraints'; permitted: GeneralName[]; excluded: GeneralName[] }
  | { kind: 'crlDistributionPoints' | 'freshestCrl'; points: DistributionPoint[] }
  | { kind: 'authorityInfoAccess' | 'subjectInfoAccess'; descriptions: AccessDescription[] }
  | { kind: 'subjectDirectoryAttributes'; attributes: string[] }
  | { kind: 'sctList'; timestamps: { version: number; logId: string; timestamp: string }[] }
  | { kind: 'precertPoison' };

interface SignedParts {                       // Bytebereiche { start, end } im DER des Objekts
  tbs: ByteRange;                             // die signierten Daten (tbsCertificate, CertificationRequestInfo)
  signature: ByteRange;                       // Signaturbits ohne das Byte für ungenutzte Bits
  spki: ByteRange;                            // der eigene SubjectPublicKeyInfo
}

type ParseIssue =
  | { kind: 'extension-unreadable'; oid: string; reason: 'der-invalid' | 'structure-invalid' }
  | { kind: 'attribute-unreadable'; oid: string };
```

- **GeneralName:** `type` ist `dns`, `ip`, `email`, `uri`, `directory`,
  `registered-id`, `other-name` oder `other`; `value` ist der Anzeigewert (IP mit
  `/Präfix` in Name Constraints, Namen in RFC 4514, otherName als `<OID-Name>: <Wert>`).
- **Fingerprints und Key-IDs** sind Hex in Kleinbuchstaben ohne Trenner; die
  Oberfläche zeigt sie in Großbuchstaben und Bytepaaren.
- **`normalized`** (S-04-3): je Wert Unicode NFKC, Kleinschreibung, Leerraum
  zusammengefasst und an den Rändern entfernt; Werte vom Typ `other` bleiben
  als `#hex`. Innerhalb eines mehrwertigen RDN werden die Paare `OID=Wert`
  sortiert, die RDNs bleiben in Kodierreihenfolge. Gleiche Bytes heißen
  `match`, nur gleiche Vergleichsform `match-encoding-differs`
  (`CHAIN.NAME_ENCODING_DIFFERS`).
- **`signed`** zeigt nur in die Bytes des Objekts; der Worker prüft damit die
  Signatur, ohne das DER erneut zu zerlegen. Snapshots tragen die Bereiche,
  aber keine Key-Bytes.

### 2.5 Identität und Duplikate

- **Zertifikate und CSRs:** `id` = SHA-256 des DER. Dasselbe Zertifikat aus drei
  Quellen ist ein Objekt mit drei Fundstellen.
- **Private Keys:** `id` = `key:` + SHA-256 des SPKI. Fehlt der Public Key in
  der Struktur, leitet der Worker ihn seit Sprint 3 ab (EC auf den NIST-Kurven,
  Ed25519; E9, S-03-3). Nur verschlüsselte Keys und Keys anderer Kurven heißen
  `key:<InputId>-<n>`, nach ihrer laufenden Nummer in der Eingabe. Es gibt keinen
  Hash über die geheimen Bytes. Derselbe Key als PKCS#1, PKCS#8 und SEC1 wird so
  ein Objekt.
- **Platzhalter:** `missing:` + AKI oder Hash des Issuer-Namens, damit zwei
  Zertifikate mit demselben fehlenden Aussteller auf denselben Platzhalter zeigen.

## 3. Graph

```ts
interface Graph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  paths: ChainPath[];
}

type GraphNode =
  | {
      kind: 'object';
      objectId: ObjectId;
      role: Role;
      validity: 'valid' | 'expiring' | 'expired' | 'not-yet-valid' | null;   // null bei CSR und Key
      selfSignature?: SignatureStatus;       // nur bei Issuer = Subject
    }
  | {
      kind: 'placeholder';
      id: PlaceholderId;
      expectedSubject: string;
      expectedKeyId: string | null;          // AKI des Kindes
      aiaCaIssuers: string[];                // Hinweis, wo man das Zertifikat bekommt
    };

type Role = 'root' | 'intermediate' | 'leaf' | 'self-signed-leaf' | 'csr' | 'private-key';

type GraphEdge =
  | { kind: 'issued-by'; from: ObjectId; to: ObjectId | PlaceholderId; checks: IssuerChecks }
  | { kind: 'same-key'; from: ObjectId; to: ObjectId }                 // Key ↔ Zertifikat oder CSR
  | { kind: 'requested-by'; from: ObjectId; to: ObjectId; comparisonId: string };   // Zertifikat ← CSR

interface IssuerChecks {
  name: 'match' | 'match-encoding-differs' | 'mismatch';
  keyId: 'match' | 'mismatch' | 'not-applicable';     // AKI oder SKI fehlt
  signature: SignatureStatus;
}

type SignatureStatus = 'valid' | 'invalid' | 'unsupported' | 'error' | 'not-checked';

interface ChainPath {
  nodes: (ObjectId | PlaceholderId)[];       // vom Leaf zur Spitze
  end: 'root' | 'placeholder' | 'cycle' | 'depth-limit';
  preferred: boolean;                        // genau ein Pfad je Start, Regel unten
}
```

### Kanten und Pfade (Sprint 4)

- **Kandidaten** (S-04-4): ein Zertifikat ist möglicher Aussteller, wenn sein
  Subject dem Issuer des Kindes nach `normalized` gleicht oder sein SKI dem AKI
  des Kindes. Jede Kante trägt alle drei Prüfungen; die Signatur prüft der
  Worker mit WebCrypto (S-04-2), das Ergebnis liegt im Zwischenspeicher je
  Kante (`<Objekt-ID>|<SPKI-SHA-256>`) und überlebt Änderungen am Inventar.
- **Angenommen** ist eine Kante mit Signatur `valid` oder `unsupported`; nur
  angenommene Kanten bilden Pfade und führen zu Befunden über die Kette.
  `invalid` gibt `SIG.INVALID` nur, wenn das Kind keinen angenommenen
  Aussteller hat; Roots und selbstsignierte Leafs prüfen nur sich selbst.
- **Platzhalter** bekommt jedes Zertifikat ohne angenommenen Aussteller, das
  weder Root noch selbstsigniertes Leaf ist. Die ID ist `missing:` + AKI oder
  SHA-256 des normalisierten Issuer-Namens.
- **Pfade** (S-04-11) beginnen bei jedem Leaf, jedem selbstsignierten Leaf und
  jedem Zertifikat, das nichts ausgestellt hat. Die Tiefensuche folgt den
  angenommenen Kanten bis zu einer Root, einem Platzhalter, einem Zyklus oder
  der Tiefe 10 (`MAX_PATH_DEPTH`).
- **Bevorzugter Pfad** je Start, nach dieser Rangfolge: endet an einer Root im
  Inventar; alle Signaturen `valid`; kürzer; späteres Ablaufdatum des obersten
  Zertifikats; kleinere IDs (stabil). Die Oberfläche markiert Zertifikate, die
  auf keinem Pfad eines Leafs liegen, mit „in keinem Pfad“.

### Rollen

Die Rolle hängt vom Ergebnis der Signaturprüfung ab und steht deshalb im Graph,
nicht im Objekt.

| Rolle | Regel |
| --- | --- |
| Root | Issuer = Subject, CA, Selbstsignatur gültig oder nicht prüfbar |
| Intermediate | CA, nicht selbst ausgestellt |
| Leaf | keine CA oder Basic Constraints fehlt |
| Selbstsigniertes Leaf | Issuer = Subject, aber keine CA (typisch für Testserver) |
| CSR, Private Key | nach Objekttyp |

Sonderfälle (S-04-5):

- **Issuer = Subject** heißt gleiche Vergleichsform; ein leerer Name zählt nur
  bei gleichen Bytes.
- **CA** ist, wer Basic Constraints mit `cA` hat; bei Issuer = Subject zählt
  auch ein v1-Zertifikat ohne Erweiterungen (alte Roots).
- **Key-Rollover:** Issuer = Subject, CA, die eigene Signatur passt nicht, aber
  eine andere CA mit gleichem Namen hat signiert → Intermediate (Link-Zertifikat).
  Ohne einen solchen Aussteller bleibt es Root, mit `SIG.SELF_INVALID`.

### Laufzeit-Ampel

Relativ zum Prüfzeitpunkt: rot bei abgelaufen oder noch nicht gültig, gelb
unterhalb der Schwelle, sonst grün. Die Schwelle ist das Minimum aus 30 Tagen
und einem Drittel der Gesamtlaufzeit (S-04-8, U13), damit kurzlebige
Zertifikate (ACME, 90 Tage) nicht dauernd gelb sind. `VALIDITY.EXPIRES_SOON`
trägt sie als Parameter `threshold` in Tagen.

## 4. Abgleich

```ts
interface Comparison {
  id: string;
  kind: 'csr-certificate' | 'key-object';
  left: ObjectId;                            // CSR bzw. Private Key
  right: ObjectId;                           // Zertifikat bzw. Zertifikat oder CSR
  sameKey: boolean | 'unknown';              // unknown: Key ohne Public Key
  origin: 'same-key' | 'single-pair' | 'manual';   // Herkunft der Zuordnung (S-06-2)
  subject?: 'same' | 'changed';
  subjectChanges?: { removed: string[]; added: string[] };   // Attribute als `OU=…`
  subjectAltNames?: { kept: GeneralName[]; missing: GeneralName[]; added: GeneralName[] };
  extensions?: { oid: string; status: 'kept' | 'changed' | 'missing' | 'added' }[];
}
```

Abgleiche entstehen automatisch, wenn die Public Keys gleich sind (`same-key`);
bei verschiedenen Keys, wenn genau ein CSR und genau ein Leaf ohne Partner im
Bestand liegen (`single-pair`); oder von Hand (`manual`, U5, S-06-2). Der
Key-Abgleich ist rein strukturell über den SHA-256 des SPKI (S-06-3).
Verglichen werden die beantragten Erweiterungen; „ergänzt“ zählt nur bei Key
Usage, Extended Key Usage und Basic Constraints (S-06-4).

## 5. Befunde

```ts
interface Finding {
  code: FindingCode;                         // z. B. 'SIG.INVALID'
  severity: 'error' | 'warning' | 'info';    // fest je Code, aus dem Katalog
  refs: Ref[];                               // Objekte, Kanten, Fragmente, Eingaben
  params: Record<string, string | number>;   // Werte für die Texte
}

interface FindingDefinition {
  code: FindingCode;
  severity: 'error' | 'warning' | 'info';
  category: 'input' | 'signature' | 'chain' | 'validity' | 'match' | 'algorithm';
  sources?: {                                // mehrere seit Sprint 9 (S-09-5)
    kind: 'rfc' | 'cabf' | 'implementation' | 'guidance';
    document: string;
    section?: string;
    url?: string;                            // fest im Katalog, nie aus Eingaben
  }[];
  precautionary?: true;                      // nur mit vorsorglicher Prüfung (S-09-3)
  text: Record<'de' | 'en', { title: string; what: string; why: string; fix: string }>;
}
```

- Regeln liefern nur Code und Parameter; die Texte stehen im Katalog.
- Der Schweregrad ist fest je Code. Braucht ein Fall einen anderen Schweregrad,
  bekommt er einen eigenen Code. Das hält Tests und Berichte eindeutig.
- `kind` einer Quelle trennt RFC-Vorgaben, CA/B-Forum-Regeln, das Verhalten
  einzelner Implementierungen (siehe W8) und Richtlinien von Behörden wie NIST
  oder NSA (`guidance`, seit Sprint 9).
- Positive Ergebnisse (Signatur gültig, Key passt) sind Status in Graph und
  Abgleich, keine Befunde.

Die Liste der Codes steht im [Befundkatalog](befundkatalog.md).

## 6. Snapshot und Nachrichten

```ts
interface Snapshot {
  revision: number;
  validationTime: string;                    // Prüfzeitpunkt, ISO 8601
  precautionary: boolean;                    // vorsorgliche Prüfung an (S-09-7)
  inputs: InputInfo[];
  fragments: Fragment[];
  objects: InventoryObject[];                // Private Keys ohne geheime Bytes; bis S3 auch ungelesene
  graph: Graph;
  comparisons: Comparison[];
  findings: Finding[];
}
```

| Richtung | Nachricht | Zweck |
| --- | --- | --- |
| Oberfläche → Worker | `addInputs` | Dateien oder Paste hinzufügen |
| Oberfläche → Worker | `removeInput`, `clear` | Bestand verkleinern oder leeren; Key-Tresor wird mit geleert |
| Oberfläche → Worker | `setValidationTime` | Prüfzeitpunkt ändern |
| Oberfläche → Worker | `setPrecautionary` | vorsorgliche Prüfung an oder aus (S-09-7) |
| Worker → Oberfläche | `snapshot` | neuer Stand |
| Worker → Oberfläche | `progress`, `fatal` | Fortschritt, nicht behebbarer Fehler |

Ab v1 kommt `exportKey` dazu, nur nach ausdrücklicher Bestätigung (W5).
