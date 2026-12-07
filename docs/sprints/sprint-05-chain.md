# Sprint 05: Chain

Stand: 07.12.2026 · umgesetzt, Endabnahme offen

## Ziel

Nach diesem Sprint zeigt der Bereich „Chain“ die Pfade des gewählten Objekts
als typografisches Rückgrat (E18): der bevorzugte Pfad als durchgehende Linie
mit großen Namen von der Root bis zum Leaf, weitere Pfade als Zweige, fehlende
Aussteller als Platzhalter, Status an Knoten und Kanten mit Symbol und Text.
Die Auswahl ist zwischen Chain, Bestand, Details und Befunden gekoppelt.

## Scope

| Im Sprint | Nicht im Sprint |
| --- | --- |
| Rückgrat der Auswahl nach Mockup 05 und Referenzbildschirm, in HTML und CSS, ohne Layout-Bibliothek (S-05-2) | Gesamtgraph aller Objekte, elkjs, Verschieben und Zoomen (S-05-2) |
| Ansicht je Art der Auswahl: Leaf, CA, CSR und Key mit gleichem Key, Leerzustände (S-05-5) | Abgleichskanten CSR ↔ Zertifikat und der Abgleich selbst (S6) |
| Knoten mit Rolle, Algorithmus und Laufzeit; Kanten mit Signatur, Namens- und Key-ID-Marken; Platzhalter mit erwartetem Subject, Key-ID und AIA-URL | Zeitachse (v1) |
| weitere Pfade als Zweige, bevorzugter Pfad markiert; Zyklus und Tiefengrenze | |
| Kästen neben dem Knoten: gleicher Key, abgelehnte Ausstellerkandidaten, `issuing_ca` ohne Signatur | |
| gekoppelte Auswahl mit Anker-Regel; automatische Auswahl, solange nichts gewählt ist | |
| Tastatur: Knoten als Buttons, Pfeiltasten im Rückgrat; schmale Fenster | |
| Bausatz `Spine` wandert in die Komponenten der App | |
| zwei neue Korpusfälle: Tiefengrenze, vier Pfade | |

Bezug zu den Anforderungen: Chain-Graph (U4) mit Signaturprüfung, Laufzeit-Ampel
und fehlenden Gliedern. Zeile 68 der Anforderungen („alle geladenen Objekte als
Graph“) wird über Bestand und Auswahl erfüllt; die Abweichung steht als W10 in
den offenen Punkten (S-05-3).

**Befunde:** keine neuen Codes.

**Gestaltungsreferenz:** Mockups [05 Chain mit zwei Pfaden](../design/mockups/05-chain-light.png),
[Referenzbildschirm](../design/mockups/reference-light.png) und seine
[schmale Fassung](../design/mockups/reference-narrow-light.png),
[09 Extreme Daten](../design/mockups/09-extreme-light.png); Bausatz `Spine`.

## Vorab geprüft

- **Architektur und Sprint-Schnitt** planen einen Gesamtgraphen mit elkjs in
  einem eigenen Worker (E8), mit Verschieben und Zoomen. E18 und alle Mockups
  zeigen dagegen die Chain als Rückgrat des gewählten Objekts: Mockup 09 hat
  52 Objekte im Bestand, die Chain zeigt „1 path, complete“. Ein Rückgrat
  braucht keinen Layout-Algorithmus. Entschieden in S-05-2 und S-05-3.
- **Offene Punkte:** keiner ist für S5 fällig. U5 gehört zur Planung von S6.
- **Datenmodell:** Der Kern liefert seit S4 Knoten mit Rolle, Laufzeit und
  Selbstsignatur, Platzhalter, alle `issued-by`-Kanten mit ihren drei
  Prüfungen (auch abgelehnte Kandidaten), `same-key`-Kanten und alle Pfade mit
  `preferred`. Die Vault-`issuing_ca` ohne Signatur ist keine Kante, wenn ihr
  Name nicht passt; sie steht im Befund `VAULT.ISSUING_CA_NOT_ISSUER`.
- **Oberfläche:** Der Bereich heißt „Chain graph“ und zeigt einen
  Leerzustand. `Spine` gibt es nur im Mockup-Bausatz
  (`apps/web/design/kit/Spine.tsx`). Unter 1000 px stapelt die App die
  Bereiche schon.
- **Abhängigkeiten:** keine neuen; elkjs ist nicht installiert und kommt nicht
  dazu.

## Entscheidungen

| # | Entscheidung | Begründung |
| --- | --- | --- |
| S-05-1 | Scope wie oben in einem Sprint. Branch `sprint/05-chain`, Dokument `sprint-05-chain.md`, Entscheidungen `S-05-N`; Planungsdokument als erster Commit, Push und Draft-PR nach Freigabe | wie bisher |
| S-05-2 | **Löst E8 ab (neue Entscheidung E19):** Die Chain zeigt die Pfade des gewählten Objekts als Rückgrat nach E18, gebaut mit HTML und CSS aus den Bausteinen `Spine`. Keine Layout-Bibliothek, kein Layout-Worker, kein SVG; statt Verschieben und Zoomen wird gescrollt. elkjs kommt nicht ins Projekt | die Mockups sind das Ziel; ein Rückgrat hat feste Spalten, dafür braucht es kein Schichtenlayout. Spart 1,65 MB und eine EPL-2.0-Abhängigkeit |
| S-05-3 | Abweichungen werden festgehalten: E19 in der Architektur, E8 „abgelöst durch E19“, Oberfläche (2.4) und Technologie (§5) ohne elkjs; W10 „Anforderung 68 gegen E18“ entschieden; Scope und Abnahme von S5 im Sprint-Schnitt angepasst. Das Anforderungsdokument bleibt unverändert | eine neue Session soll den Grund finden, ohne dieses Dokument zu kennen |
| S-05-4 | Kopf des Bereichs: Titel „Chain“ (DE ebenso), daneben die Zusammenfassung „N paths“ und das Ende des bevorzugten Pfads: complete, root missing, issuer missing, cycle, depth limit; bei mehreren Pfaden „preferred path marked“ | Mockups 05, 09 und Referenz |
| S-05-5 | Ansicht je Auswahl. **Leaf und selbstsigniertes Leaf:** seine Pfade, der bevorzugte als Rückgrat, das Leaf unten mit dem größten Namen. **Intermediate oder Root:** der Pfad von der CA aufwärts, die CA unten hervorgehoben; darunter „Issues N certificates: …“ mit Links zu den Kindern; liegt die CA auf mehreren Pfaden, zählen die verschiedenen Wege von ihr aufwärts. **CSR oder Key mit `same-key`:** die Chain dieses Zertifikats, CSR oder Key als hervorgehobener Kasten „same key“. **CSR oder Key ohne Zertifikat:** Leerzustand „No certificate with this key in the inventory.“ **Unlesbares Objekt:** Leerzustand mit Verweis auf die Details | jede Auswahl hat eine sinnvolle Chain; der Abgleich selbst folgt in S6 |
| S-05-6 | Automatische Auswahl, solange nichts gewählt ist: das erste Leaf in der Sortierung der Objektliste, sonst das erste Objekt. Eine eigene Auswahl überschreibt das nie; wird das gewählte Objekt entfernt, gilt die Regel erneut | Status und Chain sind nach dem Laden sofort sichtbar |
| S-05-7 | Anker-Regel: Die Chain behält ihren Anker, solange das gewählte Objekt in ihr sichtbar ist (Rückgrat, Zweig, Kasten); die Details folgen der Auswahl, die Chain markiert nur. Neu verankert wird, wenn die Auswahl auf ein Objekt fällt, das die Chain nicht zeigt, gleich ob aus Bestand, Befunden, Details oder Chain | ein Klick im Rückgrat soll das Rückgrat nicht umbauen |
| S-05-8 | Kanten: Signaturstatus immer; Name und Key-ID nur, wenn sie nicht glatt passen, als weitere Marke („Name encoded differently“, „Key ID differs“, „Key ID not given“ als Hinweis). Gestrichelte Linie zum Platzhalter. Kanten sind nicht fokussierbar; ihre Befunde erreicht man über die Befundliste und den Abschnitt „Issuers“ | Mockup 05 zeigt nur die Signatur; Abweichungen sollen auffallen, ohne das Rückgrat zu füllen |
| S-05-9 | Knoten: Zeile aus Rolle, Key-Algorithmus und Laufzeit („valid until …“, „expires in …“, „expired … ago“, „not yet valid“), bei Roots „self-signed“ mit dem Zustand der Selbstsignatur. Marke nach der Laufzeit-Ampel. Platzhalter mit gestricheltem Kreis, „Missing“, „Not in the inventory“, erwarteter Key-ID und AIA-URL | Mockups 05 und Referenz |
| S-05-10 | Weitere Pfade: je Pfad ein kompakter Zweig rechts neben dem Rückgrat, auf Höhe des Abzweigs; er zeigt nur seine eigenen Knoten und Kanten und schließt mit „joins at …“ bzw. „also issues …“. Höchstens drei Zweige, weitere hinter „Show N more paths“. Zweig-Knoten sind auswählbar. „Preferred path“ als Marke am Rückgrat, sobald es mehr als einen Pfad gibt | Mockup 05; Cross-Zertifikate bleiben lesbar |
| S-05-11 | Kästen neben einem Knoten: Keys und CSRs mit gleichem Key („same key“, neutral); abgelehnte Ausstellerkandidaten mit ungültiger Signatur und die `issuing_ca` einer Vault-Antwort, die nicht signiert hat (rot, mit kurzem Grund). Zertifikate ohne Pfad stehen nur im Bestand und in den Befunden. Jeder Kasten ist auswählbar | Referenzbildschirm |
| S-05-12 | Zyklus: das Rückgrat endet oben mit „↻ back to <Name>“ und der Marke „Cycle“ (Warnung), ohne den Knoten zweimal zu zeichnen. Tiefengrenze: oben „… path continues; shown up to 10 certificates“ | beide Enden haben noch kein Mockup; gezeigt in der Zwischenabnahme |
| S-05-13 | Tastatur und Bewegung: Knoten und Kästen sind Buttons in DOM-Reihenfolge (Root oben, Leaf unten; Kästen nach ihrem Knoten; Zweige nach dem Rückgrat); Pfeil hoch und runter springen zwischen den Knoten des Rückgrats; Enter und Leertaste wählen. Nur die Auswahlfläche hat einen kurzen Übergang; ein Neuaufbau der Chain springt ohne Animation; `prefers-reduced-motion` gilt | Prinzip 7 der Gestaltung; Abnahme „vollständig per Tastatur“ |
| S-05-14 | Ansichtsmodell als reine Funktion `apps/web/src/features/chain/chainView.ts` (Snapshot und Anker → Rückgrat, Zweige, Kästen, Marken, Zusammenfassung), im Haupt-Thread; React rendert nur das Modell. Der Kern ändert sich nur, wenn ein Wert fehlt | höchstens zehn Glieder; kein Worker nötig |
| S-05-15 | Die Bausteine `Spine`, `SpineNode`, `SpineEdge`, `SpineAside`, `SpineUrl` ziehen nach `apps/web/src/components/chain/` und bekommen Zweige, Pfeiltasten, Auswahl und `UnsafeText`. Der Mockup-Bausatz nutzt sie von dort; geänderte Mockup-Bilder werden angesehen und in der Zwischenabnahme genannt | E18: Mockups und Code laufen nicht auseinander |
| S-05-16 | Neue Fälle in `tools/corpus-gen/src/analysis.ts` mit OpenSSL-Gegenprobe: `broken/depth-limit` (Kette mit 12 Ebenen, Pfad bis Tiefe 10, Ende `depth-limit`) und `algorithms/four-paths` (Leaf mit vier Pfaden über quer signierte Intermediates, `CHAIN.MULTIPLE_PATHS`) | Tiefengrenze und „Show N more paths“ brauchen echtes Material |
| S-05-17 | Schmale Fenster: wie die schmale Fassung des Referenzbildschirms. Ist der Bereich selbst schmaler als etwa 560 px (Container Query), rücken Kästen und Zweige unter ihren Knoten, eingerückt an der Linie; lange Namen umbrechen wie in Mockup 09 | Referenz in 900 px |
| S-05-18 | Reihenfolge: Planungsdokument mit E19, W10, E8 und Sprint-Schnitt; `Spine` in die Komponenten; `chainView` mit Tabellentest über den Korpus; neue Korpusfälle; Chain-Bereich, Anker, automatische Auswahl, Texte DE/EN; **Zwischenabnahme** mit Screenshots echter Korpusfälle in hell und dunkel (Vault-Rotation, Cross-Zertifikat, Key-Rollover, Zyklus, Tiefengrenze, fehlender Aussteller, gewählte CA); danach Tests, Baselines, Doku, Endabnahme | einige Zustände haben kein Mockup; ein „passt“ vor den Baselines spart Nacharbeit |

## Aufgaben

1. **Planungsdokument** als erster Commit; E19 und E8 in der Architektur, W10
   in den offenen Punkten, S5 im Sprint-Schnitt, Statustabelle (S-05-3).
2. **Bausteine:** `Spine` nach `src/components/chain/`, Bausatz umgestellt,
   Mockup-Bilder geprüft (S-05-15).
3. **Ansichtsmodell** `chainView` (S-05-5, S-05-8 bis S-05-12, S-05-14) mit
   Tabellentest über den Korpus.
4. **Korpus:** `broken/depth-limit`, `algorithms/four-paths` (S-05-16).
5. **Oberfläche:** Chain-Bereich mit Kopf (S-05-4), Anker (S-05-7),
   automatische Auswahl (S-05-6), Tastatur (S-05-13), schmale Fenster
   (S-05-17); Texte DE/EN.
6. **Zwischenabnahme** durch den Projektinhaber (S-05-18).
7. **Tests:** Komponententests, E2E in drei Browsern, Screenshot-Baselines, axe.
8. **Doku** nach der Tabelle „Doku-Update-Pflicht“.
9. **Abnahme** durch den Projektinhaber; „Ergebnis“ in diesem Dokument.

## Tests und Korpus

- **Korpus-Tabellentest (Browser-Modus):** Für jeden Fall mit Zertifikaten und
  jeden Pfadstart entspricht das Rückgrat aus `chainView` dem erwarteten
  bevorzugten Pfad (von oben nach unten, Platzhalter für `missing`), die Zweige
  den übrigen erwarteten Pfaden. Damit gilt die Abnahme für Vault-,
  Let’s-Encrypt- und `broken/`-Fälle für alle Fälle.
- **Komponenten:** Anker-Regel, automatische Auswahl, Zweige mit „Show N more
  paths“, Kästen, Pfeiltasten, Leerzustände, CA-Ansicht mit „Issues …“.
- **E2E (drei Browser):** Vault-Rotation mit Platzhalter und
  `issuing_ca`-Kasten; Cross-Zertifikat verzweigt; die Chain vollständig per
  Tastatur; `perf/` mit sichtbarer Chain unter 3 s; keine CSP-Verstöße, keine
  Anfragen; axe in hell und dunkel.
- **Screenshot-Tests hell und dunkel:** Cross-Zertifikat, Vault-Rotation,
  Key-Rollover, Zyklus, Tiefengrenze, gewählte CA. Bestehende Bilder ändern
  sich durch Chain und automatische Auswahl; jedes wird angesehen.

## Im Sprint zu prüfen

| Prüfung | Ausweg, falls nein |
| --- | --- |
| Tragen die Bausteine aus dem Bausatz die Zweige aus Mockup 05 ohne Umbau der Mockup-Bilder? | Bausteine anpassen, Unterschiede in der Zwischenabnahme zeigen |
| Bleibt die Chain bei vier Pfaden und langen Namen in 1440 × 900 lesbar? | weniger sichtbare Zweige vor „Show N more paths“ |
| Halten Container Queries die CSP ein und laufen in allen drei Browsern? | Media Query auf die Fensterbreite |

## Doku-Update-Pflicht

| Datei | Änderung | Wann |
| --- | --- | --- |
| `docs/sprints/README.md` | Stand von S5 | jetzt und nach der Umsetzung |
| `docs/architektur/README.md` | E19 neu, E8 abgelöst; Oberfläche (2.4) und Technologie (§5) ohne elkjs | mit diesem Planungsdokument |
| `docs/architektur/offene-punkte.md` | W10 entschieden | mit diesem Planungsdokument |
| `docs/sprints/sprint-schnitt.md` | Scope und Abnahme von S5 | mit diesem Planungsdokument |
| `docs/architektur/README.md` | Oberfläche (2.4) nach dem Stand der Umsetzung | Umsetzung |
| `docs/architektur/testkorpus.md` | neue Fälle | Umsetzung |
| `docs/design/README.md` | Stand von Mockup 05 und Referenz; Bausteine `Spine` in den Komponenten; neue Zustände | Umsetzung |
| `corpus/README.md` | neue Fälle (englisch) | Umsetzung |
| dieses Dokument | Abschnitt „Ergebnis“ | nach der Umsetzung |

## Abnahme

- [ ] Für jeden Korpusfall mit Zertifikaten zeigt die Chain die erwarteten Knoten, Kanten und Platzhalter (Tabellentest).
- [ ] Das Cross-Zertifikat und `algorithms/four-paths` zeigen Zweige; der bevorzugte Pfad ist markiert.
- [ ] Die Vault-Rotation zeigt den Platzhalter mit erwartetem Subject und den Kasten der `issuing_ca`.
- [ ] Die Chain ist vollständig per Tastatur bedienbar; axe ohne Verstöße, Kontraste nach WCAG AA in hell und dunkel.
- [ ] E2E in drei Browsern grün, keine CSP-Verstöße, keine Anfragen nach dem Laden.
- [ ] Mockups und App nutzen dieselben Bausteine `Spine`.
- [ ] Zwischenabnahme und Endabnahme durch den Projektinhaber.

## Ergebnis

Umgesetzt am 07.12.2026 auf `sprint/05-chain`, PR #14. Zwischenabnahme der
Chain-Zustände am 07.12.2026 bestanden („passt so“); Endabnahme durch den
Projektinhaber offen. Lokal grün: Lint, Typen, Lint-Probe, 203 Kern- und
Korpustests (Abdeckung `packages/core` 94 % der Zeilen), 251 Web- und
Komponententests (davon 83 im Tabellentest der Chain über die 82 Korpusfälle mit Pfaden), E2E in
drei Browsern (145 Tests), 72 Screenshot-Tests. Der Korpus hat 90 Fälle, 2
davon neu. Das Haupt-Bundle wuchs von 677 KB auf 700 KB (unkomprimiert);
elkjs ist nicht dazugekommen.

### Ergebnisse der Prüfungen

| Prüfung | Ergebnis |
| --- | --- |
| Tragen die Bausteine aus dem Bausatz die Zweige aus Mockup 05 ohne Umbau der Mockup-Bilder? | ja; nach dem Umzug nach `components/chain/` und allen Ergänzungen (Pfeiltasten, Knoten ohne Tab-Stopp, Kante ohne Linie, Ausrichtung an den Enden) sind alle Mockup-Bilder im Container unverändert |
| Bleibt die Chain bei vier Pfaden und langen Namen in 1440 × 900 lesbar? | nur mit dem Ausweg: drei gestapelte Zweige machten die Chain sehr hoch. Sichtbar sind jetzt zwei Zweige, weitere hinter „Show N more paths“. Lange Hostnamen bekommen Umbruchstellen nach jedem Punkt |
| Halten Container Queries die CSP ein und laufen in allen drei Browsern? | ja; der Bausatz nutzte sie schon. Keine CSP-Verstöße in den E2E-Tests, die schmale Fassung entspricht dem Referenzbild |

### Abweichungen vom Plan

- **Zwei statt drei Zweige (S-05-10):** siehe oben. Mit drei sichtbaren
  Zweigen wäre „Show 1 more path“ bei vier Pfaden auch nie erschienen, weil
  vier Pfade nur drei Zweige ergeben; in der Zwischenabnahme bestätigt.
- **Zweige in der Rangfolge des Kerns:** Pfad 2, 3 … folgen der Rangfolge
  aus S-04-11 (Root im Bestand, alle Signaturen gültig, kürzer, später
  ablaufende Spitze), nicht den IDs.
- **Knoten in Zweigen** zeigen nur die Laufzeit; ein fehlender Aussteller
  heißt nach dem CN, den sein Kind nennt, mit erwarteter Key-ID.
- **Selbstsignatur:** Die Marke steht nur bei Roots; bei einem
  Key-Rollover-Link ist die eigene Signatur erwartungsgemäß ungültig.
- **`broken/depth-limit`:** Die zwei Zertifikate oberhalb der Grenze liegen in
  einer eigenen Datei `top.pem`; im selben Bundle hätte
  `CHAIN.UNRELATED_IN_BUNDLE` sie gemeldet.
- **Korpus im Browser-Test:** Vite bettet `.pem` und `.der` nicht als Asset
  ein; ein kleines Plugin in `vitest.config.ts` liefert Dateien mit `?bytes`
  unverändert als Base64.

### Unterwegs behobene Fehler

- Neben einem hohen Kasten riss die Linie über dem untersten Knoten ab, weil
  der Knoten mittig stand; an den Enden der Linie stehen Knoten jetzt oben.
- Ein selbstsigniertes Leaf hieß „Self-signed leaf, …, self-signed“.
- `pnpm visual:update` schrieb das geänderte Bild des Prüfzeitpunkts nicht
  neu, weil die Änderung unter der Toleranz lag; Hinweis in der
  Gestaltungsreferenz.

### Offen

- Abgleich CSR ↔ Zertifikat und Key ↔ Objekt mit `MATCH.*`, U5: S6. Die
  Kästen „same key“ zeigen die Paare schon.
- U2 (Vertrauensanker) vor v1.
