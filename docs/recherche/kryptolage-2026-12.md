# Kryptolage Dezember 2026: elliptische Kurven, Post-Quanten und der PKI Inspector

Stand: 13.12.2026 · Recherche, Grundlage für die Planung eines Sprints S9

Anlass: Anfang Dezember 2026 haben die NSA, Google, Microsoft, Mozilla,
Cloudflare und Let's Encrypt innerhalb weniger Tage auf Hinweise reagiert, dass
256-Bit-Kurven schwächer sein könnten als angenommen. Dieses Dokument trennt,
was belegt ist, von dem, was vermutet wird, und prüft, was davon den PKI
Inspector betrifft.

## Kurzfassung

- **Belegt sind Termine, kein Angriff.** Chrome will ab dem 15.03.2027
  CA-Keys mit ECDSA P-256 nicht mehr vertrauen, wenn die Chain zu einer Root
  im Chrome Root Store führt. Microsoft entfernt P-256-Roots aus seinem Root
  Program (Windows 23.02.2027, Edge 15.03.2027). Mozilla spricht von einem
  „substantial advance in classical cryptanalysis of at least one widely
  deployed public-key cryptosystem“ und stellt Firefox auf P-384 vor X25519 und
  P-256 um, wenn kein hybrides Post-Quanten-Verfahren verfügbar ist.
- **Nicht belegt ist, welche Kurve betroffen ist und wie stark.** Öffentlich
  gezeigt ist kein Angriff. Dass P-256, X25519 und Ed25519 gemeint sind, ist
  eine Lesart des NSA-Advisory (Filippo Valsorda), keine Aussage der NSA. Eine
  gemeinsame Erklärung von ONCD, NSA und CISA sagt, die Fortschritte seien
  keine „immediate and widespread threat“.
- **Unabhängig davon läuft die Frist für alle klassischen Verfahren.** Laut der
  finalen NIST IR 8547 (Oktober 2026, nur über Sekundärquellen geprüft) gelten
  RSA, ECDSA und EdDSA nach 2030 als veraltet und sind nach 2035 nicht mehr
  zugelassen.
- **Post-Quanten-Verfahren sind nicht betroffen.** Die Gitter-Papiere eines
  KI-Labors vom 30.11.2026 sind theoretisch; ML-KEM und ML-DSA sind in der
  Praxis nicht gebrochen.
- **Für den PKI Inspector relevant:** Er zeigt heute Algorithmus und Kurve,
  bewertet sie aber nicht. CA-Zertifikate mit P-256-Key, die im März 2027 in
  Chrome und Edge durchfallen, erkennt er nicht als Problem. Zertifikate mit
  ML-DSA, die Vault Enterprise seit 2.2.0 ausstellen kann, meldet er nur als
  nicht prüfbar (`SIG.UNSUPPORTED`).

## 1. Was belegt ist

Gelesen in den Primärquellen, sofern nicht anders vermerkt.

| Quelle | Datum | Aussage | Geltungsbereich |
| --- | --- | --- | --- |
| [Google Chrome](https://blog.google/security/keeping-https-connections-safe-in-chrome/) | 03.12.2026, ergänzt 11.12.2026 | „As of March 15, 2027, Chrome intends to stop trusting Certification Authority (CA) keys using ECDSA P-256“; danach Vollbild-Warnung | CA-Keys in Chains zu Roots im Chrome Root Store, also Roots und Intermediates; private PKIs mit lokal vertrauten Roots blockt Chrome nicht; Leaf-Keys nur „strongly encouraged“ zu wechseln |
| [Microsoft Trusted Root Program](https://github.com/TrustedRootProgram/Program-Requirements/blob/main/Announcements.md) | 04.12.2026 | „Microsoft will remove trust in ECDSA P-256 root certificates“ | Roots im Programm; Windows 23.02.2027, Edge 15.03.2027 |
| [Mozilla](https://blog.mozilla.org/en/mozilla/post-quantum-transition/) | 03.12.2026 | klassischer Kryptoanalyse-Fortschritt bei mindestens einem verbreiteten Verfahren; Firefox bevorzugt weiter X25519MLKEM768, sonst P-384 vor X25519 und P-256; P-384 und RSA-4096 „not believed to be at immediate risk“ | Schlüsselaustausch in Firefox; ein Plan für CAs folgt nach Abstimmung mit ihnen |
| NSA-Advisory „Immediate Actions to Push Toward Post-Quantum“, zitiert bei [Valsorda](https://words.filippo.io/nsa-advisory/) und [CSO](https://www.csoonline.com/article/4256210/nsa-urges-immediate-post-quantum-shift-after-ai-labs-report-cryptography-breakthroughs.html) | 01./02.12.2026 | Inventur soll „elliptic curves other than P-384 or P-521 for ECDH or ECDSA, EdDSA“ markieren; „RSA 3K or P-384 as the base size for roots“; Frist „immediately“ | Betreiber; nennt weder Kurve noch Angriff |
| [Cloudflare](https://blog.cloudflare.com/project-quantum-leap/) | 03.12.2026 | vollständig Post-Quanten 2027 statt 2029 | eigene Systeme mit RSA oder elliptischen Kurven |
| Let's Encrypt (über [Sekundärquellen](https://hackaday.com/2026/12/11/this-week-in-security-shaky-curves-nemesiis-hashicorp-keys-malicious-slicers/)) | 03.12.2026 | ACME-Clients sollen P-384 und RSA-3072 als Standard nehmen; die ECDSA-Intermediates sind schon P-384 | P-256 und RSA-2048 werden weiter ausgestellt |
| [RFC 9881](https://www.rfc-editor.org/info/rfc9881) | Oktober 2025 | ML-DSA-44, -65 und -87 in X.509-Zertifikaten und CRLs | Standards Track |
| [Vault 2.2.0, Release Notes](https://developer.hashicorp.com/vault/docs/updates/release-notes) | 2026 | „The PKI secrets engine supports … ML-DSA X.509 certificates“ | nur Enterprise |

Laut [ctlogs.dev](https://ctlogs.dev/blog/post-quantum-tls-certificates)
stammten 27,5 % der im November 2026 ausgestellten TLS-Zertifikate von CAs mit
P-256-Key.

## 2. Was nicht belegt ist

- **Welche Kurve und wie stark:** Kein Hersteller und keine Behörde nennt
  Kurve, Angriff oder Aufwand. Die New York Times berichtet laut
  [BleepingComputer](https://www.bleepingcomputer.com/news/security/anthropic-blocks-ai-assisted-cryptanalysis-amid-fears-of-ecc-weakness/)
  von einem klassischen, nicht quantenbasierten Angriff, den KI-Labore gefunden
  hätten und der nur „a weaker variant“ von ECC betreffe.
- **P-256, X25519, Ed25519:** Dass genau diese gemeint sind, folgert
  [Valsorda](https://words.filippo.io/nsa-advisory/) aus der Ausnahme für
  P-384 und P-521 im NSA-Advisory: „likely broken or significantly weaker than
  we thought“. RSA und P-384 „might be fine as an interim solution“. Die NSA
  hat diese Lesart nicht bestätigt.
- **Gitter-Verfahren:** Die vier Papiere eines KI-Labors vom 30.11.2026
  beschreiben einen Quantenalgorithmus gegen die Probleme hinter ML-KEM und
  ML-DSA. Er wirkt nur asymptotisch, bei Parametern weit über den genormten.
  [Trail of Bits](https://blog.trailofbits.com/2026/12/01/answering-your-questions-about-anthropics-lattice-cryptography-results/)
  und [CIRG](https://cirg.org/statements/1/) sehen keinen Handlungsbedarf für
  ML-KEM, ML-DSA oder FN-DSA.

## 3. Quanten: die Frist läuft ohnehin

- **NIST IR 8547, final:** laut
  [Cloud Security Alliance](https://labs.cloudsecurityalliance.org/research/csa-research-note-nist-ir8547-pqc-transition-20261030-csa-st/)
  und [Quantum Computing Report](https://quantumcomputingreport.com/nist-releases-final-ir-8547-establishing-definitive-post-quantum-cryptography-transition-timeline-and-deprecation-schedules/)
  am 27.10.2026 veröffentlicht: alle quantengefährdeten Signatur- und
  Schlüsselaustauschverfahren nach 2030 „deprecated“, nach 2035 „disallowed“.
  Anders als im Entwurf von 2024 gilt das unabhängig von der Schlüssellänge,
  also auch für RSA-3072 und P-384. Die NIST-Seite selbst war nicht erreichbar.
- **BSI TR-02102-1, Version 2026-01:** laut
  [Fraunhofer AISEC](https://www.aisec.fraunhofer.de/en/spotlights/Competence-Center-PQC/developments-in-pqc.html)
  und [postquantum.com](https://postquantum.com/security-pqc/bsi-tr-02102-cryptographic-guideline-update/)
  sollen gitterbasierte Post-Quanten-Verfahren nur hybrid eingesetzt werden,
  hashbasierte Signaturen (SLH-DSA, XMSS, LMS) auch allein. Rein klassische
  Schlüsseleinigung endet Ende 2031; für Signaturen nennen die Quellen 2035.
  Die Angaben sind nicht einheitlich; die Richtlinie selbst ist zu prüfen.
- **Aufwand für Quantenrechner:** Neue Schätzungen für den diskreten
  Logarithmus auf 256-Bit-Kurven brauchen rund 1.200 logische Qubits
  ([ePrint 2026/280](https://eprint.iacr.org/2026/280),
  [arXiv 2603.28846](https://arxiv.org/abs/2603.28846)). 256-Bit-Kurven fallen
  einem Quantenrechner also eher als RSA-2048.
- **ML-DSA im Web PKI:** RFC 9881 ist veröffentlicht. Für öffentlich vertraute
  TLS-Zertifikate hat das CA/Browser Forum laut
  [Sekundärquellen](https://quantumzeitgeist.com/ca-browser-ml-dsa-certificates-use/)
  noch nichts beschlossen. Private PKIs gehen voran, Vault Enterprise ebenso.

## 4. Einordnung des Artikels auf linuxbe.com

[„Ed25519, X25519 and P-256: what to change, and the commands to do it“](https://www.linuxbe.com/rsa-4096-hardening.html),
Jasper Nuyens, 11.12.2026.

- **Aussage:** Ed25519, X25519 und P-256 seien „(most likely) broken“, RSA ab
  2048 Bit nicht betroffen. Empfohlen werden RSA-3072 oder RSA-4096, P-384 und
  hybride Verfahren, wo beide Seiten sie können, mit Befehlen für TLS, SSH,
  DNSSEC, DKIM, GnuPG, WireGuard, IPsec, Git, JWT und Kubernetes.
- **Belege:** dieselben Ankündigungen wie in Abschnitt 1. Der Autor räumt ein:
  „There is no public maths, and I have nothing you can reproduce.“ Seine
  eigene Formulierung „Treat as broken“ trifft es genauer als die Überschrift.
- **Bewertung:** Als Checkliste für Betreiber brauchbar, als Quelle für einen
  Bruch nicht. Die Übergangsempfehlung (P-384, RSA-3072/4096) deckt sich mit
  NSA und Mozilla. RSA ist aber genauso quantengefährdet; auf Dauer helfen nur
  Post-Quanten-Verfahren. Der Artikel wirbt außerdem für eigene Projekte und
  Vorträge des Autors.

## 5. Relevanz für den PKI Inspector

### 5.1 Was Nutzer betrifft

- **CA-Zertifikate mit P-256-Key:** Öffentlich vertraute Chains mit einem
  P-256-Intermediate oder einer P-256-Root fallen im März 2027 in Chrome und
  Edge durch, P-256-Roots unter Windows schon im Februar. Wer eine Chain im
  Tool prüft, sollte das sehen.
- **Private PKIs, zum Beispiel Vault:** Chrome blockt sie nicht. Bestätigt sich
  der Verdacht gegen P-256, betrifft er sie aber genauso. Der Vault-Korpusfall
  `vault/v1-issue-json-ec` hat einen Leaf-Key auf P-256.
- **Laufzeiten über 2030 und 2035 hinaus:** Roots und Intermediates mit RSA
  oder ECC und 10 bis 20 Jahren Laufzeit überdauern die Fristen der NIST IR
  8547. Das passt zur Anforderung „Best Practices“ („RSA 2048 an einer Root mit
  20 Jahren Laufzeit“, Should).
- **ML-DSA-Zertifikate:** Vault Enterprise stellt sie aus. Der PKI Inspector
  zeigt sie heute ohne Signaturprüfung und mit `SIG.UNSUPPORTED` (W7: ML-DSA
  erst in v2).

### 5.2 Was das Tool heute tut

- Algorithmus, Schlüssellänge und Kurve stehen in den Details und an jedem
  Knoten der Chain, ohne Bewertung.
- Kein Befund bewertet Algorithmen. SHA-1 wird geprüft, aber nicht gemeldet
  (S-04-2, R4).
- „Extract CSR“ übernimmt den Key des Zertifikats. Ist das ein P-256- oder
  Ed25519-Key, schreibt ein neuer CSR die Kurve fort.

### 5.3 Die eigene Sicherheit des Tools

- Die App tauscht selbst keine Schlüssel aus und baut keine Verbindungen auf.
  Ihr Schutz hängt nicht an elliptischen Kurven.
- Die Auslieferung über TLS bestimmt der Host: auf GitHub Pages GitHub, beim
  Container der TLS-Endpunkt des Betreibers. Das README könnte für diesen
  Endpunkt hybriden Schlüsselaustausch (X25519MLKEM768) und Zertifikate mit
  P-384 oder RSA-3072 empfehlen.

## 6. Vorschlag für S9 (zur Planung)

Die Lage ändert sich gerade wöchentlich. Was das Tool meldet, muss deshalb
klar trennen zwischen Fakten mit Datum, begründetem Verdacht und der
allgemeinen Quantenfrist.

1. **Immer an, weil Fakt mit Datum:** ein Befund an CA-Zertifikaten mit
   P-256-Key. Er nennt die Termine von Chrome und Microsoft, misst sie am
   Prüfzeitpunkt und sagt, dass Chrome private PKIs nicht blockt. Das Tool
   kennt keinen Trust Store (U2); der Text gilt deshalb „wenn die Root
   öffentlich vertraut ist“.
2. **Hinter einem Schalter („vorsorgliche Prüfung“, die Idee des
   Projektinhabers):**
   - ein Befund an jedem Key auf P-256, Curve25519 oder Ed25519: „möglicherweise
     geschwächt“, mit Quellen, ausdrücklich ohne öffentlichen Angriff;
   - ein Befund für RSA, ECDSA und EdDSA, deren Laufzeit über die NIST-Fristen
     (Ende 2030, Ende 2035) reicht.
3. **Best Practices aus den Anforderungen,** im selben Zug oder später: RSA
   unter 2048 Bit, Signaturen mit SHA-1.
4. **W7 vorziehen (eigener Sprint):** ML-DSA lesen und prüfen. Zu klären sind
   eine Bibliothek, falls WebCrypto ML-DSA in den Zielbrowsern noch nicht
   kann, deren Lizenz und Größe, Korpusfälle mit ML-DSA und das
   Prüfer-Verzeichnis (E10).

Zu entscheiden in der Planung:

- welche Befunde immer an sind und welche hinter dem Schalter;
- Schweregrade;
- wo der Schalter sitzt und ob er gespeichert wird (W6 erlaubt in
  `localStorage` bisher nur Sprache und Theme);
- wie Befunde Quellen außerhalb von RFCs verlinken: Heute gibt es nur Links
  auf RFCs und X.690;
- wie das Tool zeigt, auf welchem Stand diese Hinweise sind, weil es offline
  nichts nachladen kann;
- Korpusfälle für jeden neuen Code;
- ob „Extract CSR“ bei P-256- und Ed25519-Keys einen neuen Key empfiehlt.

## Quellen

Primärquellen:

- Google: [Keeping HTTPS connections safe in Chrome](https://blog.google/security/keeping-https-connections-safe-in-chrome/)
- Microsoft: [Trusted Root Program, Announcements](https://github.com/TrustedRootProgram/Program-Requirements/blob/main/Announcements.md)
- Mozilla: [Accelerating our post-quantum transition](https://blog.mozilla.org/en/mozilla/post-quantum-transition/)
- Cloudflare: [Cloudflare will be fully post-quantum in 2027](https://blog.cloudflare.com/project-quantum-leap/)
- IETF: [RFC 9881](https://www.rfc-editor.org/info/rfc9881)
- HashiCorp: [Vault release notes](https://developer.hashicorp.com/vault/docs/updates/release-notes)
- IACR: [ePrint 2026/280](https://eprint.iacr.org/2026/280); arXiv: [2603.28846](https://arxiv.org/abs/2603.28846)
- Linux Belgium: [Ed25519, X25519 and P-256: what to change](https://www.linuxbe.com/rsa-4096-hardening.html)

Einordnung und Sekundärquellen:

- Filippo Valsorda: [What to Make of the NSA Advisory](https://words.filippo.io/nsa-advisory/)
- CSO Online: [NSA urges immediate post-quantum shift](https://www.csoonline.com/article/4256210/nsa-urges-immediate-post-quantum-shift-after-ai-labs-report-cryptography-breakthroughs.html)
- BleepingComputer: [Anthropic blocks AI-assisted cryptanalysis amid fears of ECC weakness](https://www.bleepingcomputer.com/news/security/anthropic-blocks-ai-assisted-cryptanalysis-amid-fears-of-ecc-weakness/)
- Trail of Bits: [Answering your questions about Anthropic's lattice cryptography results](https://blog.trailofbits.com/2026/12/01/answering-your-questions-about-anthropics-lattice-cryptography-results/)
- CIRG: [Initial Assessment of Anthropic's Findings on Lattice Cryptography](https://cirg.org/statements/1/)
- Cloud Security Alliance: [NIST IR 8547 Final](https://labs.cloudsecurityalliance.org/research/csa-research-note-nist-ir8547-pqc-transition-20261030-csa-st/)
- Quantum Computing Report: [NIST releases final IR 8547](https://quantumcomputingreport.com/nist-releases-final-ir-8547-establishing-definitive-post-quantum-cryptography-transition-timeline-and-deprecation-schedules/)
- Fraunhofer AISEC: [Developments in PQC](https://www.aisec.fraunhofer.de/en/spotlights/Competence-Center-PQC/developments-in-pqc.html)
- postquantum.com: [BSI TR-02102 update](https://postquantum.com/security-pqc/bsi-tr-02102-cryptographic-guideline-update/)
- Hackaday: [This Week In Security: Shaky Curves](https://hackaday.com/2026/12/11/this-week-in-security-shaky-curves-nemesiis-hashicorp-keys-malicious-slicers/)
- ctlogs.dev: [Chrome will stop trusting P-256 CAs](https://ctlogs.dev/blog/post-quantum-tls-certificates)
- Quantum Zeitgeist: [CA/Browser Forum and ML-DSA certificates](https://quantumzeitgeist.com/ca-browser-ml-dsa-certificates-use/)
