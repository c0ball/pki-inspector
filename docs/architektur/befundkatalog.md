# Befundkatalog (MVP)

Stand: 08.12.2026 · alle 34 Codes umgesetzt (MVP, 0.1.0); Quellen verlinkt seit 0.2.0

Jeder Befund hat einen festen Code, einen festen Schweregrad und im Code-Katalog
Texte auf Deutsch und Englisch: was gefunden wurde, warum das ein Problem ist,
wie man es behebt. Jeder Code braucht mindestens einen Korpusfall; ein Test
erzwingt das (siehe [Testkorpus](testkorpus.md)).

**Codes:** `BEREICH.NAME`, englisch und in Großbuchstaben. Sie sind stabil, weil
sie später in JSON-Berichten und Tickets stehen. Ein Code wird nicht umbenannt,
sondern höchstens abgelöst.

**Schweregrade:** Fehler (bricht die Verwendung), Warnung (bricht sie
wahrscheinlich oder in manchen Clients), Hinweis (gut zu wissen).

**Quellen:** Die Spalte „Quelle“ steht im Code als `source` (`document`,
`section`). Seit Sprint 7 verlinkt die Oberfläche sie: RFCs auf
`https://www.rfc-editor.org/rfc/rfcNNNN.html#section-X.Y`, Zusätze wie
`(a)(1)` als Text dahinter, mehrere Abschnitte je ein Link, X.690 auf die
Seite der ITU (`packages/core/src/findings/links.ts`).

Diese Liste ist der Entwurf; endgültig wird sie in der Planung des jeweiligen
Sprints.

## Eingabe

| Code | Schweregrad | Befund | Quelle |
| --- | --- | --- | --- |
| `INPUT.REPAIRED` | Hinweis | Ein Block wurde repariert: `\n`-Escapes, fehlende Umbrüche, Einrückung oder Leerzeichen, falsche Zeilenlänge, fehlendes Padding. CRLF, Text um die Blöcke und das Listenformat der Vault-CLI gelten nicht als Reparatur (S-02-9) | RFC 7468 |
| `INPUT.UNRECOGNIZED` | Warnung | Datei oder Block nicht erkannt; mit Grund und den ersten Bytes | – |
| `INPUT.UNREADABLE` | Fehler | Typ erkannt, Inhalt nicht lesbar, z. B. abgeschnittenes DER oder ungültiges Base64 | X.690 |
| `INPUT.EXTENSION_UNREADABLE` | Warnung | Eine Erweiterung lässt sich nicht lesen; das übrige Objekt schon | RFC 5280, 4.2 |
| `INPUT.NOT_YET_SUPPORTED` | Hinweis | PKCS#12, CRL oder einzelner Public Key (SPKI) erkannt; Unterstützung folgt in v2 | – |
| `INPUT.PKCS7_EXTRA_CONTENT` | Hinweis | PKCS#7 enthält außer Zertifikaten auch CRLs oder signierte Daten; im MVP werden nur die Zertifikate gelesen | RFC 5652, 5.1 |
| `INPUT.LABEL_MISMATCH` | Hinweis | PEM-Label passt nicht zum Inhalt, z. B. PKCS#7 unter `BEGIN CERTIFICATE`; gelesen wird nach Inhalt | RFC 7468 |
| `INPUT.PRIVATE_KEY` | Warnung | Eingabe enthält einen Private Key; er wird nur für den Abgleich genutzt und nie angezeigt | – |
| `INPUT.ENCRYPTED_KEY` | Hinweis | Verschlüsselter Private Key; ohne Passwort kein Abgleich möglich | RFC 5958 |
| `INPUT.LIMIT_EXCEEDED` | Fehler | Eingabe zu groß oder zu tief verschachtelt, oder die Analyse wurde nach dem Timeout abgebrochen | – |
| `VAULT.ISSUING_CA_NOT_ISSUER` | Fehler | `issuing_ca` in der Vault-Antwort hat `certificate` nicht ausgestellt | – |

Umgesetzt seit Sprint 2: alle Codes dieses Abschnitts außer
`VAULT.ISSUING_CA_NOT_ISSUER` (Sprint 4, S-04-7), dazu `CHAIN.DUPLICATE`;
`INPUT.EXTENSION_UNREADABLE` seit Sprint 3.

### Parameter

Parameter sind Codes oder Zahlen, keine fertigen Texte. Die Oberfläche übersetzt
Codes wie `base64-invalid` oder `certificate` über ihren Katalog (`reason.*`,
`type.*`, `repair.*`, `content.*`, `limit.*`).

| Code | Bezug | Parameter |
| --- | --- | --- |
| `INPUT.REPAIRED` | Fragment | `repairs`: Reparaturen, durch Komma getrennt (`escaped-newlines`, `missing-line-breaks`, `whitespace`, `line-length`, `padding`) |
| `INPUT.UNRECOGNIZED` | Fragment oder Eingabe | `reason` (`binary-unknown`, `pem-label-unknown`, `openssh-key`, `json-without-pki`, `text-without-pki`, `der-unknown`), `firstBytes` (16 Bytes hex), `label` bei unbekanntem PEM-Label |
| `INPUT.UNREADABLE` | Fragment | `reason` (`base64-invalid`, `pem-end-missing`, `der-truncated`, `der-invalid`, seit Sprint 3 `structure-invalid`), `firstBytes`, `type` |
| `INPUT.EXTENSION_UNREADABLE` | Objekt | `oid`, `reason` (`der-invalid`, `structure-invalid`); die Oberfläche zeigt den Namen aus dem OID-Verzeichnis |
| `INPUT.NOT_YET_SUPPORTED` | Fragment | `type` (`pkcs12`, `crl`, `public-key`) |
| `INPUT.PKCS7_EXTRA_CONTENT` | Fragment | `content` (`crl`, `signed-data`) |
| `INPUT.LABEL_MISMATCH` | Fragment | `label`, `detected` |
| `INPUT.PRIVATE_KEY`, `INPUT.ENCRYPTED_KEY` | Eingabe | `count` |
| `INPUT.LIMIT_EXCEEDED` | Eingabe | `limit` (`input-size`, `inventory-size`, `fragments`, `json-depth`, `nesting`), `value` |
| `CHAIN.DUPLICATE` | beide Fragmente, das spätere zuerst | `first`: ID des Fragments mit dem ersten Vorkommen |

## Signaturen

| Code | Schweregrad | Befund | Quelle |
| --- | --- | --- | --- |
| `SIG.INVALID` | Fehler | Signatur passt nicht zum Key des möglichen Ausstellers, obwohl Name oder AKI passen | RFC 5280, 6.1.3 (a)(1) |
| `SIG.SELF_INVALID` | Warnung | Selbstsignatur einer Root ist ungültig. Pfadprüfungen prüfen sie meist nicht, sie deutet aber auf eine beschädigte oder falsch gebaute Root hin | RFC 5280, 6.1.1 (d) |
| `SIG.UNSUPPORTED` | Warnung | Signaturalgorithmus kann nicht geprüft werden, z. B. ML-DSA oder Brainpool | – |
| `SIG.CSR_INVALID` | Fehler | CSR-Signatur ungültig; der Besitz des Keys ist nicht belegt | RFC 2986, 3 und 4.2 |

Umgesetzt seit Sprint 4 (S-04-2): `SIG.INVALID` nur, wenn kein möglicher
Aussteller angenommen ist (dann an jeder geprüften Kante); `SIG.SELF_INVALID`
bei Roots und selbstsignierten Leafs; `SIG.UNSUPPORTED` an der Kante, bei
Roots, selbstsignierten Leafs und CSRs, seit Sprint 3 auch für Algorithmen
außerhalb des MVP.

## Chain-Aufbau

| Code | Schweregrad | Befund | Quelle |
| --- | --- | --- | --- |
| `CHAIN.ISSUER_MISSING` | Warnung | Aussteller eines Leafs oder mitten im Pfad nicht im Bestand; mit erwartetem Subject, AKI und AIA-URL | RFC 5280, 4.2.2.1 |
| `CHAIN.ROOT_MISSING` | Hinweis | Pfad endet an einem Intermediate, dessen Aussteller fehlt: vermutlich die Root, in Server-Bundles üblich | RFC 5246, 7.4.2; RFC 8446, 4.4.2 |
| `CHAIN.NAME_MISMATCH` | Fehler | AKI = SKI, aber Issuer des Kindes ≠ Subject des Ausstellers | RFC 5280, 6.1.3 (a)(4) |
| `CHAIN.KEY_ID_MISMATCH` | Fehler | Namen passen, aber AKI ≠ SKI; viele Clients verwerfen dann den Aussteller | RFC 5280, 4.2.1.1 |
| `CHAIN.NAME_ENCODING_DIFFERS` | Warnung | Namen gleich, aber anders kodiert (z. B. PrintableString vs. UTF8String); Clients mit Byte-Vergleich finden den Aussteller nicht | RFC 5280, 4.1.2.6 und 7.1 |
| `CHAIN.ORDER` | Warnung | Reihenfolge in einem Bundle ist nicht Leaf → Intermediates → Root; nicht bei PKCS#7, dort ist keine Reihenfolge definiert | RFC 5246, 7.4.2; RFC 8446, 4.4.2 |
| `CHAIN.DUPLICATE` | Hinweis | Zertifikat steht mehrfach in einem Bundle | – |
| `CHAIN.UNRELATED_IN_BUNDLE` | Hinweis | Bundle enthält ein Zertifikat, das zu keinem Pfad seines Leafs gehört | – |
| `CHAIN.MULTIPLE_PATHS` | Hinweis | Mehrere mögliche Pfade, z. B. durch ein Cross-Zertifikat | RFC 4158 |
| `CHAIN.CYCLE` | Warnung | Zertifikate bilden einen Zyklus | RFC 4158 |

Entschieden in der Planung von Sprint 4 (S-04-6): `CHAIN.ISSUER_MISSING` ist
aufgeteilt. Endet ein Pfad an einem Intermediate, gilt `CHAIN.ROOT_MISSING`; ohne
Vertrauensanker (U2) ist das eine Faustregel, deshalb nur ein Hinweis. Beide
nur, wenn kein Zertifikat im Bestand überhaupt Kandidat war; sonst erklären die
Befunde an der Kante, warum er nicht passt.

Umgesetzt seit Sprint 4: alle Codes dieses Abschnitts (`CHAIN.DUPLICATE` seit
Sprint 2). `CHAIN.ORDER` und `CHAIN.UNRELATED_IN_BUNDLE` gelten je Eingabe mit
mehreren Zertifikaten in fester Reihenfolge (S-04-12).

### Parameter

Bezug `Kante` heißt `{ kind: 'edge', from: Kind, to: Aussteller oder Platzhalter }`.
Die Texte nennen beide Enden als `{child}` und `{issuer}`; die Oberfläche setzt
dafür die Namen aus dem Bezug ein, sie sind keine Parameter.

| Code | Bezug | Parameter |
| --- | --- | --- |
| `SIG.INVALID` | Kante | `algorithm`: Signaturalgorithmus des Kindes |
| `SIG.SELF_INVALID`, `SIG.CSR_INVALID` | Objekt | `algorithm` |
| `SIG.UNSUPPORTED` | Kante oder Objekt | `algorithm`, `reason` (`algorithm-unknown`, `key-import-failed`) |
| `CHAIN.ISSUER_MISSING`, `CHAIN.ROOT_MISSING` | Kante zum Platzhalter | `expectedSubject`, `aki`, `aia` (erste caIssuers-URL); leer, wenn nicht vorhanden |
| `CHAIN.NAME_MISMATCH` | Kante | `issuerName` (Issuer des Kindes), `subjectName` (Subject des Ausstellers) |
| `CHAIN.KEY_ID_MISMATCH` | Kante | `aki`, `ski` |
| `CHAIN.NAME_ENCODING_DIFFERS` | Kante | `childType`, `issuerType`: String-Typen am ersten abweichenden Wert |
| `CHAIN.ORDER` | Fragment | `issuerAt`: Fragment des Ausstellers, das zu früh steht |
| `CHAIN.UNRELATED_IN_BUNDLE` | Fragment | – |
| `CHAIN.MULTIPLE_PATHS` | Objekt (Start der Pfade) | `count` |
| `CHAIN.CYCLE` | alle Objekte des Zyklus | `length` |
| `VAULT.ISSUING_CA_NOT_ISSUER` | Kante vom Zertifikat zu `issuing_ca` | – |

## Laufzeit

| Code | Schweregrad | Befund | Quelle |
| --- | --- | --- | --- |
| `VALIDITY.EXPIRED` | Fehler | Zum Prüfzeitpunkt abgelaufen | RFC 5280, 4.1.2.5 und 6.1.3 (a)(2) |
| `VALIDITY.NOT_YET_VALID` | Fehler | Zum Prüfzeitpunkt noch nicht gültig | RFC 5280, 4.1.2.5 und 6.1.3 (a)(2) |
| `VALIDITY.EXPIRES_SOON` | Warnung | Läuft bald ab: Restlaufzeit unter min(30 Tage, ⅓ der Gesamtlaufzeit), ab Sprint 4 (S-04-8) | – |

Umgesetzt seit Sprint 3, je Zertifikat (auch Roots, nie CSRs). Gültig heißt
`notBefore ≤ t ≤ notAfter`, beide Grenzen gehören dazu. Parameter, alle mit
Bezug auf das Objekt: `VALIDITY.EXPIRED` `notAfter` (ISO 8601) und `days` (seit
Ablauf), `VALIDITY.NOT_YET_VALID` `notBefore` und `days` (bis Beginn),
`VALIDITY.EXPIRES_SOON` `notAfter`, `days` (verbleibend) und `threshold`
(Schwelle dieses Zertifikats in Tagen, seit Sprint 4 min(30, ⅓ der Laufzeit),
U13). Die Oberfläche formatiert die Zeitpunkte in UTC.

## Abgleich

| Code | Schweregrad | Befund | Quelle |
| --- | --- | --- | --- |
| `MATCH.CSR_KEY_DIFFERS` | Fehler | Gegenübergestellte CSR und Zertifikat haben verschiedene Public Keys: genau ein CSR und ein Leaf ohne Partner im Bestand, oder von Hand zugeordnet (U5, S-06-2) | RFC 2986, 4.1 |
| `MATCH.SAN_MISSING` | Warnung | SAN aus dem CSR fehlt im Zertifikat | – |
| `MATCH.SAN_ADDED` | Hinweis | Zertifikat enthält SANs, die nicht im CSR standen | – |
| `MATCH.SUBJECT_CHANGED` | Hinweis | Die CA hat das Subject gegenüber dem CSR verändert | – |
| `MATCH.EXTENSION_CHANGED` | Hinweis | Erweiterung aus dem CSR fehlt, wurde verändert oder ergänzt | – |
| `MATCH.KEY_UNMATCHED` | Warnung | Private Key passt zu keinem Zertifikat und keinem CSR im Bestand | – |
| `MATCH.KEY_CHECK_UNAVAILABLE` | Hinweis | Key-Abgleich nicht möglich (verschlüsselt oder Algorithmus nicht unterstützt) | – |

Umgesetzt seit Sprint 6 (S-06-2 bis S-06-8). `MATCH.CSR_KEY_DIFFERS`,
`MATCH.SAN_*`, `MATCH.SUBJECT_CHANGED` und `MATCH.EXTENSION_CHANGED` beziehen
sich auf die Kante CSR → Zertifikat; in den Texten steht `{child}` für den CSR
und `{issuer}` für das Zertifikat. „Ergänzt“ zählt bei Erweiterungen nur für
Key Usage, Extended Key Usage und Basic Constraints.

### Parameter

| Code | Bezug | Parameter |
| --- | --- | --- |
| `MATCH.CSR_KEY_DIFFERS` | Kante CSR → Zertifikat | `csrKey`, `certificateKey` (Algorithmus und Größe) |
| `MATCH.SAN_MISSING` | Kante CSR → Zertifikat | `nameType` (`dns`, `ip` …), `value`; je fehlendem Namen ein Befund |
| `MATCH.SAN_ADDED` | Kante CSR → Zertifikat | `names`: `type:value`, durch Komma getrennt |
| `MATCH.SUBJECT_CHANGED` | Kante CSR → Zertifikat | `removed`, `added`: Attribute als `OU=…` |
| `MATCH.EXTENSION_CHANGED` | Kante CSR → Zertifikat | `oid`, `status` (`changed`, `missing`, `added`); je Erweiterung ein Befund |
| `MATCH.KEY_UNMATCHED` | Key | – |
| `MATCH.KEY_CHECK_UNAVAILABLE` | Key | `reason` (`encrypted`, `no-public-key`) |

## Nicht im MVP

Pfadvalidierung (Basic Constraints, pathLen, keyCertSign, Name Constraints,
EKU-Verkettung), Verwendung, Best Practices und Sperrung folgen ab v1 als
weitere Bereiche (`PATH.*`, `USAGE.*`, `BP.*`, `CRL.*`).
