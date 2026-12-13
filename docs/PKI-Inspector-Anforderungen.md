# PKI Inspector – Anforderungen (Entwurf)

Stand: 07.12.2026 · Raphael · Entscheidungen aus der Architekturabstimmung eingearbeitet (siehe [offene Punkte](architektur/offene-punkte.md))

## Ziel und Abgrenzung

Der PKI Inspector ist eine rein clientseitige Web-App, die Zertifikate, CSRs, Chains und CRLs aus beliebigen Quellen einliest, verständlich darstellt und Fehler erklärt. Er schließt die Lücke zwischen reinen Viewern (VS-Code-Extensions, XCA), CLI-Tools (openssl, certigo, y509) und Lintern (pkilint, zlint).

**Im Scope:** Einlesen, Visualisieren, Chain-Aufbau, Signatur- und Pfadprüfung, Abgleich CSR ↔ Zertifikat, Erklärungen zu Fehlern, Formatkonvertierung.

**Nicht im Scope (vorerst):** Ausstellen oder Signieren von Zertifikaten (kein CA-Ersatz), Verwaltung von Schlüsseln, Live-Verbindungen zu TLS-Servern, Abrufen von Zertifikaten über eine URL. Ein Browser kann den TLS-Handshake nicht per JavaScript auslesen, Server-Chains müssen also eingefügt werden (z. B. aus `openssl s_client -showcerts`); warum auch der Abruf einzelner Zertifikatsdateien entfällt, steht unter [U14](architektur/offene-punkte.md#u14--zertifikate-über-eine-url-abrufen).

## Leitprinzipien

Alle Daten bleiben im Browser. Daraus folgt, dass die App ohne Backend auskommt und sich als statische Seite lokal, im Unternehmen oder öffentlich betreiben lässt.

1. **Keine Nutzdaten verlassen den Browser:** Anfragen gehen nur an die eigenen statischen Dateien. Eine strenge Content Security Policy (`connect-src 'none'`) blockiert `fetch`, XHR, WebSockets und das Laden fremder Ressourcen technisch, nicht nur per Versprechen. Sie wird als HTTP-Header gesetzt und steht zusätzlich als Meta-Tag in `index.html`, damit sie auch auf anderen Webservern gilt. Eine Navigation der ganzen Seite zu einer fremden URL kann eine CSP nicht verhindern; deshalb gehören wenige, gepinnte und bei Updates geprüfte Abhängigkeiten dazu. Keine Telemetrie, keine externen CDNs.
2. **Offline-fähig:** Als PWA nutzbar; nach dem ersten Laden funktioniert die App ohne Netzverbindung. Die Seite behält `connect-src 'none'`; nur der Service Worker bekommt `connect-src 'self'`, um die eigenen Dateien zwischenzuspeichern.
3. **Private Keys mit Vorsicht:** Erkennen und für den Abgleich mit Zertifikat oder CSR nutzen, aber nie im Klartext anzeigen. Deutliche Warnung, wenn eine Eingabe einen Key enthält. Kein Speichern in `localStorage`.
4. **Tolerantes Einlesen:** Lieber erkennen und erklären, was in einer Datei steckt, als mit „ungültiges Format“ abzubrechen.
5. **Erklären statt nur anzeigen:** Jeder Befund sagt, was nicht stimmt, warum das ein Problem ist und wie man es behebt.
6. **Nachvollziehbar:** Open Source, reproduzierbarer Build, damit Teams der gehosteten Version vertrauen können.

**Prioritäten:** In den Tabellen unten heißt Must „Pflicht bis v1“, nicht „im MVP“. Was ins MVP gehört, legt die [Roadmap](#roadmap) fest.

## Anwendungsfälle

Die App ist auf sieben wiederkehrende Situationen aus dem PKI-Alltag ausgelegt.

| # | Situation | Was die App liefern soll |
| --- | --- | --- |
| U1 | Ein Zertifikat schnell verstehen | Lesbare Zusammenfassung: Subject, SANs, Laufzeit, Algorithmus, Key Usage, Aussteller |
| U2 | Vault-Antwort prüfen | JSON einfügen, Zertifikat, CA und `ca_chain` werden automatisch getrennt und als Chain gezeigt |
| U3 | CSR ↔ ausgestelltes Zertifikat | Gleicher Public Key? Welche SANs und Extensions wurden übernommen, geändert oder ergänzt? |
| U4 | Chain vollständig und korrekt? | Graph mit Status pro Verbindung, fehlende Zwischenzertifikate, falsche Reihenfolge, Duplikate |
| U5 | „Warum lehnt der Client das ab?“ | Pfadprüfung nach RFC 5280 mit Erklärung jedes Fehlers |
| U6 | Neue CA planen oder prüfen | Basic Constraints, pathLen, Name Constraints, Key Usage der CA gegen Best Practices prüfen |
| U7 | Passt der Key zum Zertifikat? | Abgleich Private Key ↔ Zertifikat ↔ CSR, ohne den Key anzuzeigen |

## Eingabeformate

Die Eingabe erfolgt per Drag & Drop, Dateiauswahl oder Einfügen aus der Zwischenablage, auch mehrere Dateien gleichzeitig. Eine Erkennungsschicht bestimmt das Format selbst und zeigt an, was sie gefunden hat (z. B. „Vault-JSON: 1 Zertifikat, 2 CA-Zertifikate, 1 Private Key“).

| Format | Typische Quelle | Priorität |
| --- | --- | --- |
| PEM, auch mehrere und gemischte Blöcke in einer Datei | openssl, Bundles, Webserver-Configs | Must |
| DER (binär) und Base64 ohne PEM-Header | Windows-Export, Vault `format=der` | Must |
| Vault-JSON (`certificate`, `issuing_ca`, `ca_chain`, `private_key`, auch mit `data`-Hülle) | `vault write pki/issue/…`, API-Antworten | Must |
| Vault `pem_bundle` (Key + Zertifikat in einem Feld) | Vault | Must |
| Vault-CLI als Tabelle (ohne `-format=json`), einzelne Felder (`-field=…`), Kopie aus der Vault-Weboberfläche | Vault | Must |
| PKCS#10 CSR | Antragsteller | Must |
| Private Keys (PKCS#1, PKCS#8, SEC1 `EC PRIVATE KEY`) – nur für Abgleich | Vault, openssl | Must |
| PKCS#7 / .p7b (enthaltene Zertifikate; auch unter falschem PEM-Label) | Windows, CA-Downloads | Must |
| PKCS#12 / .pfx mit Passwort (lokal entschlüsselt) | Windows, Java, Appliances | Should |
| CRL | CA, CDP-URL | Should |
| JSON-Ausgaben anderer Tools (cert-manager Secrets, Kubernetes `tls.crt` Base64) | Kubernetes | Could |
| Java KeyStore (JKS/JCEKS) | Java-Anwendungen | Could |
| SSH-Zertifikate | Vault SSH Engine | Could |

Fehlertoleranz: Leerzeichen, Windows-Zeilenumbrüche, eingefügte `\n`-Escapes aus JSON und fehlende Zeilenumbrüche im PEM werden repariert. Was nicht gelesen werden kann, wird mit Grund angezeigt statt verworfen.

**Referenzquellen für Tests:** HashiCorp Vault, Let’s Encrypt und Red Hat Identity Management bzw. FreeIPA. certbot legt `cert.pem`, `chain.pem`, `fullchain.pem` und `privkey.pem` als PEM ab. IdM nutzt eine Dogtag-CA; `ipa cert-show` gibt das Zertifikat als einzeiliges Base64-DER ohne PEM-Header aus, certmonger legt PEM-Dateien ab. Alle drei verwenden Standard-X.509, Sonderformate sind nicht nötig.

## Visualisierung

Die Oberfläche hat vier Ansichten, die sich auf denselben geladenen Bestand beziehen.

1. **Chain-Graph:** Alle geladenen Objekte als Graph vom Root bis zum Leaf. Cross-Zertifikate und mehrere mögliche Pfade werden als verzweigter Graph dargestellt, nicht als Liste.
    1. Jede Kante zeigt ihren Status: Signatur gültig, Namen passen (Issuer = Subject), AKI = SKI.
    2. Knoten zeigen Rolle (Root, Intermediate, Leaf, CSR, Key), Laufzeit-Ampel und Algorithmus.
    3. Fehlende Glieder erscheinen als gestrichelter Platzhalter mit dem erwarteten Subject.
2. **Detailansicht:** Lesbare Darstellung jedes Feldes. Extensions mit Klartextnamen und Erklärung, OIDs aufgelöst, Fingerprints (SHA-1, SHA-256), Seriennummer in Hex und Dezimal.
3. **ASN.1-Ansicht:** Strukturbaum mit Hex-Dump, gekoppelt an die Detailansicht. Ein Klick auf ein Feld markiert die Bytes. Wichtig für Encoding-Fehler (z. B. PrintableString vs. UTF8String).
4. **Diff-Ansicht:** Zwei Objekte nebeneinander, Unterschiede markiert. Standardfälle: CSR ↔ Zertifikat, altes ↔ erneuertes Zertifikat, Zertifikat aus Vault ↔ Zertifikat auf dem Server. Das MVP zeigt den Abgleich CSR ↔ Zertifikat zunächst als Tabelle (gleicher Key, Subject, SANs übernommen/fehlend/ergänzt, Extensions); die Diff-Ansicht nutzt später dieselbe Vergleichslogik.

Ergänzend: eine Zeitachse der Laufzeiten aller Zertifikate einer Chain. So fällt sofort auf, wenn ein Leaf länger gültig ist als seine CA.

## Prüfungen und Debugging-Hilfen

Jede Prüfung erzeugt Befunde im gleichen Format: Schweregrad (Fehler, Warnung, Hinweis), was gefunden wurde, warum es ein Problem ist, wie man es behebt und die Quelle (z. B. RFC 5280, Abschnitt 4.2.1.9).

| Bereich | Prüfungen | Beispiel-Befund | Priorität |
| --- | --- | --- | --- |
| Signaturen | Issuer-Signatur pro Kante, Selbstsignatur von Roots, CSR-Signatur (Proof of Possession) | „Intermediate B ist nicht mit dem Key von Root A signiert, obwohl die Namen passen“ | Must |
| Chain-Aufbau | Name-Chaining, AKI/SKI, fehlende Glieder, Reihenfolge im Bundle, Duplikate, mehrere Pfade | „Bundle enthält Root vor Intermediate; viele Server erwarten Leaf zuerst“ | Must |
| Pfadvalidierung (RFC 5280) | Basic Constraints, pathLenConstraint, keyCertSign, Laufzeiten, Name Constraints, EKU-Verkettung | „pathLen=0 an Intermediate A verbietet Intermediate B darunter“ | Must |
| CSR ↔ Zertifikat ↔ Key | Gleicher Public Key, übernommene und veränderte SANs und Extensions | „SAN `api.intern` aus dem CSR fehlt im Zertifikat“ | Must |
| Verwendung | Hostname/IP gegen SAN, EKU für Server/Client-Auth, Key Usage passend zum Algorithmus | „ECDSA-Zertifikat mit keyEncipherment“ | Should |
| Best Practices | Schlüssellängen, Hash-Algorithmen, Laufzeiten, Seriennummer-Entropie, fehlende SKI/AKI | „RSA 2048 an einer Root mit 20 Jahren Laufzeit“ | Should; Schlüssellängen, Hash-Algorithmen, P-256 an CAs und Quantenfristen seit 0.3.0 (Sprint 9, E21) |
| Profile / Linting | zlint als WebAssembly (CA/B Forum TLS, RFC 5280, ETSI); eigene Unternehmensprofile als zusätzliche Regeln in TypeScript | „CN nicht in SANs enthalten“ | Could |
| Sperrung | Zertifikat gegen geladene CRL prüfen, CRL-Signatur und -Aktualität | „CRL ist seit 3 Tagen abgelaufen“ | Could |

**Algorithmen:** Das MVP unterstützt RSA mit 2048, 3072 und 4096 Bit (PKCS#1 v1.5 und PSS), ECDSA mit P-256, P-384 und P-521 sowie Ed25519, alles über WebCrypto. Seit 0.4.0 (Sprint 10, W7) prüft es auch ML-DSA-44, -65 und -87 (FIPS 204, RFC 9881) in Zertifikaten, CSRs und Private Keys, mit der JavaScript-Bibliothek `@noble/post-quantum`, weil WebCrypto ML-DSA noch nicht in allen Browsern anbietet (E22, R5). ML-KEM und Composite-Zertifikate sind vorerst nicht geplant. Brainpool und Ed448 sind optional.

## Export und Hilfswerkzeuge

- **Bundle korrigieren:** Chain in der richtigen Reihenfolge (Leaf → Intermediates, optional mit Root) als PEM ausgeben, Duplikate und Fremdzertifikate entfernt.
- **Konvertieren:** PEM ↔ DER, Vault-JSON → einzelne PEM-Dateien, PKCS#7 → PEM. Private Keys nur auf ausdrücklichen Wunsch exportieren.
- **openssl-Äquivalent:** Zu jeder Prüfung den passenden Befehl anzeigen (z. B. `openssl verify -CAfile … -untrusted …`), damit man das Ergebnis auf der Kommandozeile nachvollziehen kann.
- **Bericht:** Befunde als Markdown oder JSON exportieren, z. B. für ein Ticket oder eine Kundendokumentation.
- **Teilbarer Zustand ohne Server:** Optional eine Analyse als Datei speichern und später wieder laden. Keine Links, die Zertifikatsdaten in der URL tragen.

## Nicht-funktionale Anforderungen

| Bereich | Anforderung |
| --- | --- |
| Datenschutz | Kein Netzwerkverkehr nach dem Laden, per CSP erzwungen; keine Persistenz von Keys; Zustand nur im Speicher |
| Betrieb | Statische Dateien ohne Backend, ausgeliefert als Docker-Image mit unprivilegiertem nginx, der auch CSP und weitere Sicherheits-Header setzt; dieselben Dateien laufen auf jedem anderen Webserver, die CSP kommt dort über das Meta-Tag mit. WebCrypto gibt es nur im Secure Context: Außerhalb von `localhost` braucht der Container einen TLS-Endpunkt davor (Reverse Proxy, Ingress); die App erklärt, wenn er fehlt. Lokaler Betrieb heißt Container oder lokaler Webserver, nicht Öffnen per `file://`. Jedes Release läuft außerdem öffentlich auf GitHub Pages (Sprint 8, E20) |
| Leistung | Bundle mit 50 Zertifikaten in unter 1 s analysiert; kein festes Größenlimit, die Größe wird bei jedem Build gemessen und berichtet; das zlint-Modul wird erst bei Bedarf nachgeladen |
| Browser | Aktuelle Versionen von Chrome, Edge, Firefox und Safari |
| Sprache | Ab dem MVP Deutsch und Englisch, in der Oberfläche umschaltbar; Fachbegriffe (Subject, SAN, AKI) bleiben englisch |
| Bedienung | Ab dem MVP Tastatursteuerung, Dark Mode, Kontraste nach WCAG AA |
| Qualität | Testkorpus mit echten und absichtlich fehlerhaften Zertifikaten aus Vault, Let’s Encrypt und Red Hat IdM; jeder Befund hat einen Testfall |
| Lizenz | Open Source unter Apache 2.0; ausdrückliche Patentlizenz für Beitragende, Kennzeichnung geänderter Dateien |
| Entwicklung | Quellcode auf GitHub, CI mit GitHub Actions, Docker-Image in der GitHub Container Registry (`ghcr.io`) |

## Technische Architektur

Die App ist eine Pipeline ohne Server: Eingaben werden erkannt, geparst und in ein gemeinsames Objektmodell überführt, auf dem Analyse und Oberfläche arbeiten. Alle Bausteine laufen im Browser; nach dem Laden gibt es keinen Netzwerkzugriff (CSP).

```
Eingabe ──► Format-Erkennung ──► Parser
                                   │
                                   ▼
Oberfläche ◄── Analyse-Engine ◄── Objektmodell
```

| Baustein | Aufgabe |
| --- | --- |
| Eingabe | Drag-and-Drop, Datei, Paste; mehrere Dateien zugleich |
| Format-Erkennung | PEM, DER, Vault-JSON, PKCS#7, PKCS#12, Keys; repariert kaputtes PEM |
| Parser | `@peculiar/x509`, `asn1js`; X.509, CSR, CRL, Keys |
| Objektmodell | Zertifikate, CSRs, CRLs, Keys (nie angezeigt); Beziehungen als Graph |
| Analyse-Engine | Chain-Aufbau, Signaturen, Pfadprüfung RFC 5280, Regeln erzeugen Befunde; WebCrypto + JS-Krypto |
| Oberfläche | Chain-Graph, Details, ASN.1, Diff, Befunde, Export |

**Vorgeschlagener Stack:** TypeScript und Vite; React; `@peculiar/x509` und `asn1js` für Parsing und Chain-Aufbau; WebCrypto für Signaturen, später ergänzt um eine JavaScript-Bibliothek für ML-DSA; ein Graph-Layout wie elkjs für den Chain-Graph. Rechenintensive Prüfungen laufen in einem Web Worker, damit die Oberfläche flüssig bleibt.

**Auslieferung:** Ein mehrstufiger Dockerfile baut die App mit Node und kopiert nur die statischen Dateien in ein unprivilegiertes nginx-Image. Ein Container genügt für lokalen Betrieb und internes Hosting.

Die ausgearbeitete Architektur steht in [architektur/README.md](architektur/README.md).

## Roadmap

Das MVP löst zuerst das konkrete Problem: Vault-Ausgaben und Bundles lesen und als Chain zeigen.

| Phase | Inhalt | Fertig, wenn |
| --- | --- | --- |
| MVP | Must-Formate inkl. aller Vault-Ausgabeformen, `pem_bundle` und PKCS#7 (aus v2 vorgezogen); Detailansicht; Chain-Graph mit Signaturprüfung, Laufzeit-Ampel, fehlenden Gliedern, Reihenfolge und Duplikaten; CSR ↔ Zertifikat-Abgleich als Tabelle inkl. CSR-Signatur; Key-Abgleich; Deutsch/Englisch, Dark Mode, Tastatursteuerung | Jede Vault-Ausgabe aus dem Arbeitsalltag wird korrekt als Chain angezeigt; der Umfang steht im [Testkorpus](architektur/testkorpus.md#31-vault-abnahmeumfang) |
| v1 | Pfadvalidierung nach RFC 5280 mit Erklärungen, Verwendung (Hostname/IP gegen SAN, EKU), ASN.1-Ansicht, Diff-Ansicht, Zeitachse, Export, openssl-Äquivalente, PWA/Offline | Ein „warum geht das nicht?“-Fall lässt sich ohne openssl klären |
| v2 | PKCS#12, CRL, ML-DSA-Prüfung, Best-Practice-Regeln, eigene Profile, Berichte | Tool ist fürs Team oder öffentlich hostbar |
| später | Linting über zlint (als WebAssembly), JKS, SSH-Zertifikate, Brainpool, Ed448 | nach Bedarf |

## Offene Fragen

- [ ] Warum zeigt die VS-Code-Extension Vault-Zertifikate nicht an? Wird während der Entwicklung mit echten Vault-Ausgaben geprüft.
- [ ] Welche Quellen außer Vault, Let’s Encrypt und IdM sind wichtig (Windows-CA, Kubernetes/cert-manager, Java-Keystores)?
- [ ] Wer nutzt das Tool: nur du, dein Team, Kunden oder öffentlich?
- [ ] Gibt es interne Zertifikatsprofile, gegen die geprüft werden soll?
- [ ] zlint als WebAssembly: Bundle-Größe und Ladezeit in einem kurzen technischen Test prüfen.
