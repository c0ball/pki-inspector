# Datenmodell

Stand: 07.12.2026 · Entwurf zur Abstimmung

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
  container: 'pem' | 'der' | 'base64' | 'json' | 'vault-json' | 'vault-table' | 'pkcs7' | 'unknown';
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
type InventoryObject = PkiObject | UnparsedObject;

interface UnparsedObject extends ObjectBase {   // nur bis Sprint 3
  kind: 'certificate' | 'csr';
  parsed: false;                    // erkannt und per SHA-256 identifiziert, Felder noch nicht gelesen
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
  subject: NameInfo;
  publicKey: PublicKeyInfo;
  signatureAlgorithm: AlgorithmInfo;
  requestedExtensions: ExtensionInfo[];       // aus dem Attribut extensionRequest
  attributes: { oid: string; name?: string; masked?: true }[];   // challengePassword nur „vorhanden“
  summary: { subjectAltNames: GeneralName[]; keyUsage: string[] | null; extKeyUsage: string[] | null };
}
```

### 2.3 Private Key

```ts
interface PrivateKeyObject extends ObjectBase {   // im Snapshot, ohne geheime Bytes
  kind: 'private-key';
  format: 'pkcs1' | 'pkcs8' | 'sec1' | 'pkcs8-encrypted' | 'pem-encrypted';
  algorithm: KeyAlgorithm;                    // 'rsa' | 'ec' | 'ed25519' | 'unknown'
  params: { bits?: number; curve?: string };
  publicKey: PublicKeyInfo | null;            // wenn aus dem Key ablesbar
  publicKeySource: 'embedded' | 'probe-only' | 'unavailable';
}

interface KeyVaultEntry {                     // nur im Worker, nie im Snapshot
  objectId: ObjectId;
  pkcs8: Uint8Array;
  cryptoKey?: CryptoKey;                      // nicht extrahierbar importiert
}
```

`publicKeySource`: `embedded`, wenn der Key den Public Key enthält (RSA immer,
EC und Ed25519 oft); `probe-only`, wenn nur die Signatur-Probe hilft;
`unavailable` bei verschlüsselten Keys.

### 2.4 Gemeinsame Bausteine

```ts
interface PublicKeyInfo {
  algorithm: KeyAlgorithm;
  oid: string;
  rsa?: { bits: number; exponent: string };
  ec?: { curve: string };                     // 'P-256', 'P-384', 'P-521', sonst OID
  spkiSha256: string;                         // Identität des Keys über alle Objekte hinweg
  keyIdSha1: string;                          // SHA-1 des subjectPublicKey (RFC 5280, 4.2.1.2, Methode 1)
}

interface NameInfo {
  der: Uint8Array;
  display: string;                            // RFC 4514
  normalized: string;                         // Vergleichsform nach RFC 5280, 7.1 (Details Sprint 4)
  rdns: {
    type: string;                             // OID
    shortName?: string;                       // CN, O, OU …
    value: string;
    stringType: 'PrintableString' | 'UTF8String' | 'IA5String' | 'TeletexString' | 'BMPString' | 'other';
  }[][];
}

interface ExtensionInfo {
  oid: string;
  critical: boolean;
  der: Uint8Array;
  parsed: ParsedExtension | null;             // typisierte Union je bekannter Erweiterung
  error?: string;
}
```

### 2.5 Identität und Duplikate

- **Zertifikate und CSRs:** `id` = SHA-256 des DER. Dasselbe Zertifikat aus drei
  Quellen ist ein Objekt mit drei Fundstellen.
- **Private Keys:** `id` = `key:` + SHA-256 des SPKI, wenn der Public Key offen
  in der Struktur liegt (RSA immer, SEC1 und PKCS#8-EC meist, Ed25519 in PKCS#8
  v2). Sonst `key:<InputId>-<n>`, die laufende Nummer des Keys in seiner Eingabe;
  Sprint 3 leitet den Public Key dann ab (E9). Es gibt keinen Hash über die
  geheimen Bytes. Derselbe Key als PKCS#1 und als PKCS#8 wird so ein Objekt.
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
  preferred: boolean;                        // Regel für die Wahl: Sprint 4
}
```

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

Sonderfälle wie Key-Rollover-Zertifikate (Issuer = Subject, aber anderer Key)
klärt die Planung von Sprint 4.

### Laufzeit-Ampel

Relativ zum Prüfzeitpunkt: rot bei abgelaufen oder noch nicht gültig, gelb bei
weniger als 30 Tagen Restlaufzeit, sonst grün. Die Schwelle ist ein Parameter.

## 4. Abgleich

```ts
interface Comparison {
  id: string;
  kind: 'csr-certificate' | 'key-object';
  left: ObjectId;                            // CSR bzw. Private Key
  right: ObjectId;                           // Zertifikat bzw. Zertifikat oder CSR
  sameKey: boolean | 'unknown';
  method?: 'structural' | 'probe';           // beim Key-Abgleich
  subject?: 'same' | 'changed';
  subjectAltNames?: { kept: GeneralName[]; missing: GeneralName[]; added: GeneralName[] };
  extensions?: { oid: string; status: 'kept' | 'changed' | 'missing' | 'added' }[];
}
```

Abgleiche entstehen automatisch, wenn die Public Keys gleich sind. Ob man auch
Objekte mit verschiedenen Keys gegenüberstellen kann, ist offen (U5).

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
  category: 'input' | 'signature' | 'chain' | 'validity' | 'match';
  source?: { kind: 'rfc' | 'cabf' | 'implementation'; document: string; section?: string };
  text: Record<'de' | 'en', { title: string; what: string; why: string; fix: string }>;
}
```

- Regeln liefern nur Code und Parameter; die Texte stehen im Katalog.
- Der Schweregrad ist fest je Code. Braucht ein Fall einen anderen Schweregrad,
  bekommt er einen eigenen Code. Das hält Tests und Berichte eindeutig.
- `source.kind` trennt RFC-Vorgaben, CA/B-Forum-Regeln und das Verhalten
  einzelner Implementierungen (siehe W8).
- Positive Ergebnisse (Signatur gültig, Key passt) sind Status in Graph und
  Abgleich, keine Befunde.

Die Liste der Codes steht im [Befundkatalog](befundkatalog.md).

## 6. Snapshot und Nachrichten

```ts
interface Snapshot {
  revision: number;
  validationTime: string;                    // Prüfzeitpunkt, ISO 8601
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
| Worker → Oberfläche | `snapshot` | neuer Stand |
| Worker → Oberfläche | `progress`, `fatal` | Fortschritt, nicht behebbarer Fehler |

Ab v1 kommt `exportKey` dazu, nur nach ausdrücklicher Bestätigung (W5).
