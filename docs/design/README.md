# Gestaltung

Stand: 13.12.2026 · Richtung C „Präzisionswerkzeug“, festgelegt in Sprint 1b
([Planungsdokument](../sprints/sprint-01b-gestaltung.md), Architektur E18)

Dieses Dokument ist die Gestaltungsreferenz für alle Ansichten. Wer eine
Ansicht baut, nutzt die Tokens und Bausteine von hier und richtet sich nach
dem passenden Mockup. Abweichungen werden hier eingetragen, nicht im Code
versteckt.

## Zielbild (Arbeitsannahme)

U11 (Zielgruppe) ist erst vor v1 fällig; bis dahin gilt diese Annahme
(S-01b-3):

- **Hauptnutzer:** Plattform- und Ops-Engineers, die unter Zeitdruck eine kaputte
  Chain oder Vault-Ausgabe verstehen wollen („warum vertraut der Client dem
  nicht?“).
- **Zweitnutzer:** PKI-Verantwortliche, die Zertifikate im Detail prüfen.
- **Nutzung:** am Desktop, oft neben Terminal und Editor, mit eingefügtem Text aus
  der Vault-CLI.

Daraus folgt: Status in Sekunden erfassbar; hohe Dichte, ohne laut zu wirken;
technische Werte exakt lesbar und kopierbar; Fachbegriffe englisch.

## Prinzipien

1. **Hierarchie über Schrift, nicht über Rahmen.** Gewicht, Größe und Laufweite
   ordnen. Bereiche liegen Kante an Kante und sind durch Haarlinien getrennt; es
   gibt keine Kartenstapel und keinen Rahmen um alles.
2. **Farbe heißt Status, Auswahl oder Fokus.** Sonst ist die Oberfläche
   neutral. Indigo bedeutet immer „ausgewählt“ oder „Fokus“.
3. **Status nie nur über Farbe.** Jeder Zustand hat Symbol und Text. Die
   Familien bleiben auch bei Protanopie und Deuteranopie unterscheidbar.
4. **Ein lautes Element: die Chain als Rückgrat.** Eine durchgehende Linie mit
   großen Namen von Root bis Leaf, Status als kleine Marken an Knoten und
   Kanten. Alles andere ist zurückhaltend.
5. **Werte sind Werkzeuge.** Fingerprints, Seriennummern und Kennungen stehen in
   Fragment Mono, in Bytepaaren und gleichmäßigen Zeilen, sind als Ganzes
   markierbar und haben eine Kopieren-Schaltfläche.
6. **Fremde Texte sind fremd.** Namen aus Zertifikaten laufen immer durch
   `UnsafeText`: Steuer-, Bidi- und unsichtbare Zeichen erscheinen als Marke
   wie `U+202E`, nie als Wirkung.
7. **Bewegung antwortet.** Nur auf Handlungen, kurz, mit Ease-out; nichts
   bewegt sich von selbst (S-01b-14).
8. **Material nur über Inhalt.** Durchscheinend sind nur Köpfe, unter denen
   Inhalt scrollt; Systemeinstellungen für weniger Transparenz und mehr Kontrast
   machen sie deckend (S-01b-15).

## Richtung C „Präzisionswerkzeug“

Vorbild sind Inspektoren in macOS-Werkzeugen (Schlüsselbund, Xcode). Hell
zuerst, dunkel gleichwertig und eigens gestaltet; ruhige Flächen; Farbe fast
nur für Status. Die Wortmarke steht in Instrument Sans neben dem Signet, einem
kurzen Rückgrat aus drei Knoten, dessen Leaf das Indigo trägt.

### Verworfene Richtungen

In der Planung standen drei Steckbriefe zur Wahl (S-01b-5); A und B wurden nicht
gebaut.

| Richtung | Kern | Warum nicht |
| --- | --- | --- |
| A „Sicherheitsdruck“ | Urkunden und Pässe: kühles Papierweiß, Tintenblau, Siegelgrün; Source Serif 4, Source Sans 3, Source Code Pro; je Zertifikat eine aus dem SHA-256 berechnete Guilloché-Rosette | Projektinhaber wählte C. Die Rosette als Wiedererkennungszeichen steht in der Vorausschau der Architektur (S-01b-21) |
| B „Leitstand“ | Cockpit-Anzeigen: B612 und B612 Mono, Farbkonvention der Luftfahrt (Rot, Amber, Cyan, Grün), Magenta als Auswahl, hohe Dichte | Projektinhaber wählte C |

## Tokens

Quelle: [`apps/web/src/styles/tokens.css`](../../apps/web/src/styles/tokens.css).
Werte gelten für hell und dunkel getrennt; die Tabelle zeigt hell / dunkel.

### Farben

| Token | Hell | Dunkel | Verwendung |
| --- | --- | --- | --- |
| `--color-window` | `#f2f3f5` | `#1b1c20` | Fensterfläche, Bestand, Kopfzeile |
| `--color-surface` | `#ffffff` | `#232428` | Bereiche, Dialoge |
| `--color-surface-sunken` | `#f6f7f9` | `#1f2024` | Wertefelder (Fingerprints) |
| `--color-text` | `#1c1d21` | `#ecedf0` | Text |
| `--color-text-secondary` | `#5d616a` | `#a2a6af` | Meta-Zeilen, Beschriftungen |
| `--color-accent` | `#3a43c8` | `#8b91ff` | Auswahl, Fokus, Links |
| `--color-selection` | `#e9eafb` | `#2e3060` | ausgewählte Zeile oder Knoten |
| `--color-border-control` | `#7d828c` | `#6e737d` | Rahmen von Eingabefeldern (3:1) |

Ein Unit-Test (`tokens.test.ts`) rechnet jedes Paar nach: Text 4.5:1, Rahmen,
Symbole und Fokusring 3:1, auf jeder Fläche, auf der sie vorkommen.

### Statuszustände

Acht Zustände in fünf Farbfamilien (S-01b-10); Baustein `StatusMark`.

| Zustand | Familie | Symbol | Bedeutung |
| --- | --- | --- | --- |
| `error` | error | X im Kreis | Befund „Fehler“: bricht die Verwendung |
| `warning` | warning | Dreieck | Befund „Warnung“ |
| `info` | info | i im Kreis | Befund „Hinweis“ |
| `ok` | ok | Haken im Kreis | Signatur gültig, Laufzeit in Ordnung |
| `unverifiable` | neutral | Fragezeichen | nicht prüfbar (E10); ausdrücklich nicht „ungültig“ |
| `placeholder` | neutral | gestrichelter Kreis | fehlender Aussteller im Graph |
| `expiring` | warning | Uhr | läuft in weniger als 30 Tagen ab |
| `privateKey` | warning | Schlüssel | Private Key geladen |

Kleinster Abstand der Familien in OKLab: 0.057 (hell) und 0.111 (dunkel), auch
bei simulierter Protanopie und Deuteranopie; der Test verlangt mindestens 0.05.

### Typografie

| Rolle | Schrift | Größe / Zeilenhöhe | Laufweite | Gewicht |
| --- | --- | --- | --- | --- |
| Title 1 (Leaf im Rückgrat) | Instrument Sans | 28 / 34 px | −0.02 em | 610 |
| Title 2 (Namen, Details) | Instrument Sans | 22 / 28 px | −0.015 em | 610 |
| Title 3 | Instrument Sans | 17 / 22 px | −0.01 em | 610 |
| Headline (Bereichstitel) | Instrument Sans | 15 / 20 px | −0.005 em | 610 |
| Body | Instrument Sans | 14 / 20 px | 0 | 440 |
| Footnote (Meta-Zeilen) | Instrument Sans | 13.5 / 18 px | 0.01 em | 440 |
| Caption (Abschnittstitel) | Instrument Sans | 12 / 16 px | 0.02 em | ≥ 520 |
| Werte | Fragment Mono | 13 / 20 px | 0 | 400 |

- Laufweite hängt von der Größe ab: groß enger, klein weiter.
- **Punkte in Hostnamen:** Bei 13 px verschwindet der kleine Punkt von Instrument
  Sans ohne Hinting (Linux, Windows) fast; `api.example.com` las sich wie
  `apiexample.com`. Deshalb ist die Fußnote 13.5 px mit Gewicht 440, und Caption
  wird nicht unter Gewicht 520 gesetzt.
- Fragment Mono hat nur einen Schnitt: Werte sind nie fett; Hervorhebung über
  Beschriftung, Farbe oder Fläche. Die Null ist nicht durchgestrichen; in
  Hexwerten kommt kein O vor.
- Alle vier Schriftdateien werden beim Start geladen, nicht beim ersten Gebrauch:
  sonst verriete eine nachgeladene Latin-Extended-Datei dem Server, welche
  Zeichen eine Eingabe enthält.

### Abstände, Radien, Bewegung

- Abstände auf einem 4-px-Raster in `rem` (`--space-1` = 4 px bis `--space-12` =
  48 px), damit größere Systemschrift das Layout mitnimmt.
- Radien wachsen mit der Fläche: Abzeichen 3 px, Bedienelemente 5–7 px,
  Popover 10 px, Dialoge 14 px.
- Dauern 80 / 120 / 160 / 200 ms, Kurve `cubic-bezier(0.22, 1, 0.36, 1)`;
  Ladezustand erst nach 300 ms. Bei `prefers-reduced-motion` laufen
  Animationen in 0.01 ms und genau einmal.

## Bausteine

Alle unter [`apps/web/src/components/`](../../apps/web/src/components/), in der
Galerie in allen Zuständen zu sehen.

| Baustein | Datei | Zweck |
| --- | --- | --- |
| Panel | `Panel.tsx` | Bereich der Arbeitsfläche mit Kopf aus Material |
| Workspace | `app/Workspace.tsx` | Anordnung der vier Bereiche, schmal untereinander |
| AppFooter | `app/AppFooter.tsx` | Fußzeile über die ganze Breite im Fenstermaterial: „Version 0.4.0 (dff97c0)“ in Fußnotengröße und Sekundärfarbe, der Commit mit 7 Stellen in Mono, ohne bekannten Commit nur die Version; rechts Platz für spätere Links |
| EmptyState, ErrorState | `StateMessage.tsx` | sagt, was hier erscheint, oder was schiefging und was zu tun ist |
| StatusMark | `status/StatusMark.tsx` | Zustand als Zeile, Abzeichen oder Symbol |
| RoleIcon, RoleBadge | `icons/RoleIcon.tsx` | Root, Intermediate, Leaf, CSR, Key, fehlender Aussteller |
| Signet | `brand/Signet.tsx` | Zeichen neben der Wortmarke; Favicon in `public/favicon.svg` |
| Buttons | `controls.module.css` | `button`, `primary`, `quiet`, `icon` |
| SegmentedControl | `SegmentedControl.tsx` | eine Wahl aus wenigen (Sprache, Theme, Filter), optional mit Zähler |
| Tabs | `Tabs.tsx` | Ansichten desselben Objekts (Details, Abgleich) |
| Tooltip, IconButton | `Tooltip.tsx`, `IconButton.tsx` | Symbol-Schaltfläche, deren Name zugleich Tooltip ist |
| Dialog | `Dialog.tsx` | modal, dimmt das Fenster, Escape schließt; mit `primary` wird Schließen zu „Abbrechen“ und die Hauptaktion steht am Ende; `size="wide"` lässt 64 Zeichen PEM je Zeile Platz (S-07-5) |
| Switch | `Switch.tsx` | Option, die sofort wirkt, etwa die vorsorgliche Prüfung (S-09-7) |
| InfoPopover | `InfoPopover.tsx` | Info-Symbol mit erklärendem Popover (S-09-11) |
| Notice | `Notice.tsx` | Hinweis an der Eingabe oder über der Arbeitsfläche |
| Loading | `Loading.tsx` | Ladezustand mit Verzögerung |
| ObjectList | `ObjectList.tsx` | Bestand mit Einfachauswahl, Pfeiltasten bewegen die Auswahl |
| Table | `Table.tsx` | semantische Tabelle, z. B. Abgleich |
| HexValue, SerialNumber | `values/` | Kennungen in Bytepaaren, Hex oder dezimal, mit Kopieren |
| DistinguishedName, Fields, Section | `values/` | DN nach RDNs, Beschriftung und Wert, Abschnitte der Details |
| DateTimeValue | `values/DateTimeValue.tsx` | UTC absolut, relativ zum Prüfzeitpunkt |
| UnsafeText | `values/UnsafeText.tsx` | jeder fremde Text |
| CopyButton | `values/CopyButton.tsx` | Kopieren mit Bestätigung, auch für Screenreader |
| Spine, SpineNode, SpineEdge, SpineAside, SpineAsideObject, SpineUrl | `chain/Spine.tsx` | die Chain als Rückgrat: Knoten mit Marke, Kanten mit Status, Kästen daneben, kompakt als Zweig; Pfeiltasten im Rückgrat, Knoten ohne `onSelect` ohne Tab-Stopp (seit S5, E19) |

Das Rückgrat der Chain lag bis S4 nur im Mockup-Bausatz; seit S5 steht es in
`components/chain/`, und der Bausatz nutzt es von dort (S-05-15). Die Mockups
05, 06, 09 und die Referenz rendern also mit dem Code der App.
Eingabe, Eingabekarte und eine einfache Befundliste stehen seit S2 in
`src/features/input`, `src/features/inventory` und `src/features/findings`; seit
S3 die Detailansichten in `src/features/details` und Bestand und Prüfzeitpunkt in
`src/features/inventory`. `RoleIcon` kennt seit S2 die Rolle `certificate` für
Zertifikate, deren Rolle noch nicht bestimmt ist. Die App gibt React Aria ihre
Sprache über `I18nProvider` weiter (de-DE, en-GB), damit Kalender und Zeitfelder
die Sprache und den Wochenbeginn der Oberfläche haben.

## Mockups

Die Bilder sind zugleich die Baselines der Screenshot-Tests: Sie entstehen im
Playwright-Container und ändern sich nur mit `pnpm visual:update`.

| Ansicht | Sprint | Hell | Dunkel |
| --- | --- | --- | --- |
| Referenzbildschirm: Vault-Antwort nach CA-Rotation | – | [hell](mockups/reference-light.png) | [dunkel](mockups/reference-dark.png) |
| Referenzbildschirm in 900 px Breite | – | [hell](mockups/reference-narrow-light.png) | – |
| 01 Erster Start | S2 | [hell](mockups/01-first-start-light.png) | [dunkel](mockups/01-first-start-dark.png) |
| 02 Eingabe mit Erkennungs-Zusammenfassung und Key-Hinweis | S2 | [hell](mockups/02-input-light.png) | [dunkel](mockups/02-input-dark.png) |
| 03 Bestand mit Laufzeit-Ampel | S2, S3 | [hell](mockups/03-inventory-light.png) | [dunkel](mockups/03-inventory-dark.png) |
| 04 Detailansicht eines Zertifikats | S3 | [hell](mockups/04-details-light.png), [Erweiterungen](mockups/04-details-extensions-light.png) | [dunkel](mockups/04-details-dark.png) |
| 05 Chain mit zwei Pfaden über ein Cross-Zertifikat | S5 | [hell](mockups/05-chain-light.png) | [dunkel](mockups/05-chain-dark.png) |
| 06 Befundliste mit allen Schweregraden | S4 | [hell](mockups/06-findings-light.png) | [dunkel](mockups/06-findings-dark.png) |
| 07 CSR-Abgleich | S6 | [hell](mockups/07-comparison-light.png) | [dunkel](mockups/07-comparison-dark.png) |
| 08 Worker-Fehler | S2 | [hell](mockups/08-worker-error-light.png) | [dunkel](mockups/08-worker-error-dark.png) |
| 09 Extreme Daten: 50 Zertifikate, lange Namen, 40 SANs, Bidi-Zeichen | alle | [hell](mockups/09-extreme-light.png) | [dunkel](mockups/09-extreme-dark.png) |
| 10 CSR-Details: beantragte Namen und Erweiterungen, Attribute ohne Geheimnis, Kennungen, Fundstellen | S3 | [hell](mockups/10-csr-details-light.png), [unterer Teil](mockups/10-csr-details-lower-light.png) | [dunkel](mockups/10-csr-details-dark.png) |
| 11 Key-Details: Format, Kurve, Herkunft des Public Keys, Import, Fundstellen; nie der private Teil | S3 | [hell](mockups/11-key-details-light.png) | [dunkel](mockups/11-key-details-dark.png) |

Was die Mockups zeigen, aber noch nicht festlegen: Texte stehen in
`apps/web/design/kit/copy.ts` und den Bildschirmdateien, nicht im UI-Katalog;
jeder Sprint übernimmt die Texte, die er baut. Proportionen der Bereiche dürfen
je Ansicht variieren (S-01b-4), die Anordnung nicht.

### Zwischenstand nach Sprint 2

Mockup 01 und 08 sind umgesetzt. Mockup 02 und 03 bleiben der Zielzustand nach
S3 (S-02-21); S2 zeigt davon die Eingabe:

| Teil | Mockup | Stand S2 |
| --- | --- | --- |
| Kopf der Eingabe | „Inventory“ mit Textlink „Add input“ | „Input and inventory“ mit den Symbol-Schaltflächen „Add files“ und „Clear all“; zwei Aktionen passten nicht als Text in die schmale Spalte |
| Fragmentzeilen | Name des Objekts, rechts das Vault-Feld in Mono | Typ und die ersten Bytes des SHA-256 in Mono, die Fundstelle (`data.ca_chain[0]`, `line 2`) darunter. Namen gibt es erst mit dem Parser in S3 |
| Hinweise der Karte | Reparatur, Key, nicht erkannte Blöcke | Reparatur, Key und verschlüsselter Key; nicht erkannte und unlesbare Blöcke stehen als Zeile mit Statussymbol und in der Befundliste |
| Einfügefeld | nur beim ersten Start | auch unter den Karten, als „Paste text“ |
| Befundliste | Filter nach Schweregrad, Prüfzeitpunkt | sortiert nach Schweregrad, aufklappbar mit Was, Warum, Behebung und Quelle; ohne Filter und Prüfzeitpunkt (S4) |
| Chain und Details | gefüllt | leerer Zustand (S3, S5) |

Die Screenshot-Tests halten das gefüllte Inventar dieses Stands fest
(`app-inventory-*.png`).

### Stand nach Sprint 3

Mockup 03, 04, 10 und 11 sind umgesetzt bis auf Signatur-Abzeichen, Rollen und
Chain (S4, S5). Abweichungen:

| Teil | Mockup | Stand S3 |
| --- | --- | --- |
| Kopf des Bestands | Textlink „Add input“ | Symbol-Schaltflächen „Add files“ und „Clear all“ wie in S2 |
| Eingabezeilen | Name und Zahl der Teile | dazu Key-Symbol und Entfernen; aufklappbar zur Eingabekarte. Eine einzelne neue Eingabe öffnet sich einmal (Mockup 02), mehrere bleiben zu, damit die Objektliste sichtbar bleibt |
| Objektliste | Rolle und Laufzeit | vorläufige Typangabe (Zertifikat, CA-Zertifikat, selbstsignierte CA), seit S4 die Rolle; Keys mit Format und Import |
| Einfügefeld | – | unten im Bestand, unter dem Prüfzeitpunkt |
| Prüfzeitpunkt | nur die Schaltfläche | Dialog mit Kalender und Uhrzeitfeld (UTC) im Dialog selbst, ohne Popover; „Jetzt“ und „Abbrechen“ |
| Details: Kennungen | 16 Bytes je Zeile | 11 Bytes je Zeile für SHA-256, weil die Detailspalte der Arbeitsfläche schmaler ist als in den Mockups |
| Details: Hex | Großbuchstaben | der Kern liefert Kleinbuchstaben, die Ansicht schreibt sie groß |
| Erweiterungen | Name, OID, Werte | dazu die Erklärung aus dem OID-Verzeichnis; nicht ausgewertete Erweiterungen mit Rohwert |
| Befunde | Bezug wählt das Objekt | Aufklappen eines Befunds wählt sein Objekt; Befunde zum gewählten Objekt tragen den Balken links |

Screenshot-Tests: `app-details-certificate|csr|key-*.png` und
`app-check-time-*.png`, alle zum festen Prüfzeitpunkt 15.06.2027, 10:00 UTC.

### Stand nach Sprint 4

Mockup 06 ist umgesetzt bis auf den Chain-Graph (S5); Rollen und
Signatur-Abzeichen aus Mockup 03 und 04 sind nachgezogen. Abweichungen:

| Teil | Mockup | Stand S4 |
| --- | --- | --- |
| Kopf der Befundliste | Filter, rechts der Prüfzeitpunkt | Zahl und Prüfzeitpunkt links wie seit S3, Filter rechts; jede Schaltfläche trägt die Zahl ihres Schweregrads |
| Bezug eines Befunds an einer Kante | `vault-issue.json → api.example.com` | immer „Kind → Aussteller“ mit den Namen beider Zertifikate, beim Platzhalter dessen erwartetes Subject; Aufklappen wählt das Kind |
| Objektliste | Rolle und Algorithmus | Rolle und Laufzeit wie seit S3; „in no path“ hinter der Rolle bei CAs, die auf keinem Pfad eines Leafs liegen (statt eines eigenen Hinweises im Graph) |
| Details: Abzeichen | Laufzeit und Signatur | dazu „In no path“; „Signature not checkable, issuer missing“, wenn kein Aussteller angenommen ist |
| Details: Abschnitt „Issuers“ | – | neu nach dem Issuer: jeder mögliche Aussteller als Link mit den drei Prüfungen Name, Key ID und Signatur als Statusmarken; ein fehlender Aussteller mit gestricheltem Kreis, erwartetem Subject und AIA-URL; bei Issuer = Subject die Selbstsignatur. So erklärt die Detailansicht einen fehlenden Pfad auch ohne Graph |
| CSR-Details | – | Signatur-Abzeichen im Kopf |

Screenshot-Tests: `app-analysis-findings-*.png` (Vault-Rotation, Filter
„Errors“) und `app-analysis-issuers-*.png` (AKI ≠ SKI im Abschnitt „Issuers“).

### Stand nach Sprint 5

Mockup 05 und der Referenzbildschirm samt schmaler Fassung sind umgesetzt
(E19, S-05-2): die Chain der Auswahl als Rückgrat, weitere Pfade als Zweige,
Kästen daneben. Die Zwischenabnahme am 07.12.2026 bestätigte die Zustände
ohne Mockup. Abweichungen:

| Teil | Mockup | Stand S5 |
| --- | --- | --- |
| Fehlender Aussteller | CN, „Missing“, AIA-URL | dazu die erwartete Key-ID; der volle DN steht im Abschnitt „Issuers“ der Details |
| Zweig | „Second path“, Knoten mit Rolle oder „cross-signed“ | „Path 2“, „Path 3“ …; Knoten nur mit der Laufzeit, weil der Kasten schmal ist; „also issues …“ unten, „joins at …“ oben, wenn der Zweig wieder ins Rückgrat mündet |
| Zahl der Zweige | – | zwei sichtbar, weitere hinter „Show N more paths“ (Prüfung im Sprint; geplant waren drei) |
| Lange Namen | Umbruch an Bindestrichen | dazu Umbruchstellen nach jedem Punkt, damit Hostnamen neben einem Kasten nicht mitten im Label brechen |
| Knoten neben einem Kasten | mittig zum Kasten | an den Enden der Linie (Root oben, Anker unten) oben ausgerichtet, damit die Linie die Marke erreicht |
| Gewählte CA | – | die CA unten im Rückgrat, darunter „Issues N certificates:“ mit Links zu den Kindern |
| Zyklus, Tiefengrenze | – | oben „Cycle“ mit „back to …“ bzw. „Path continues; shown up to 10 certificates“ über gestrichelter Linie |
| Klick im Rückgrat | – | die Chain behält ihren Anker, solange die Auswahl in ihr sichtbar ist; die Details wechseln (S-05-7) |
| Nach dem Laden | Auswahl gesetzt | die App wählt das erste Leaf der Objektliste, solange nichts gewählt ist (S-05-6) |

Screenshot-Tests: `app-chain-cross-signed|vault-rotation|key-rollover|cycle|depth-limit|ca-*.png`
in hell und dunkel. Durch Chain und automatische Auswahl zeigen auch die
übrigen App-Bilder jetzt eine Chain und Details.

### Stand nach Sprint 6

Mockup 07 ist umgesetzt: Tabs „Details | Comparison“ im Details-Bereich, die
Abgleichstabelle und die breite Anordnung (`data-layout="comparison"`, Details
40 rem). Abweichungen und Neues:

| Teil | Mockup | Stand S6 |
| --- | --- | --- |
| Werte der Erweiterungen | „TLS Web Server Authentication“ | wie in den Details mit OID in Klammern; Ergebnis bei veränderten Listen je Eintrag „… added“ oder „… removed“ |
| SANs in der Tabelle | nur DNS-Namen | DNS-Namen ohne Präfix, andere Arten mit Präfix (`IP: …`) |
| Spalten | frei | feste Anteile (18 / 28 / 28 / 26 %), damit Namen nicht mitten im Label brechen; Umbruch nach Punkten |
| Key-Zeile | – | „Private key: matches the key in <Eingabe>“ über der Tabelle; beim Key selbst „Matches <Objekt> in <Eingabe>“ unter dem Kopf |
| Mehrere Partner | – | Umschalter „Compared with“ über der Tabelle |
| CSR ohne Partner | – | „Compare with …“ mit den Leafs im Bestand; nach der Wahl „Compared by hand.“ mit „Remove comparison“ |
| Chain | Kasten „same key“ | dazu roter Kasten „compared, key differs“ am Zertifikat (S-06-9); ein verglichener CSR zeigt die Chain seines Partners |
| OpenSSL-Hinweis | – | Link unter dem Einfügefeld, aufgeklappt Host, Port, Umschalter „macOS / Linux \| Windows“, Befehl in Mono mit Kopieren; der Befehl bricht nur zwischen Wörtern um (S-06-17) |

Screenshot-Tests: `app-comparison-table|compare-with|key-differs-*.png` und
`app-server-chain-hint-*.png` in hell und dunkel; im Bild des Hinweises ist
der Prüfzeitpunkt maskiert, weil er ohne Eingabe „jetzt“ ist.

### Stand nach Sprint 7

Kein eigenes Mockup; beide Teile folgen den vorhandenen Bausteinen.

| Teil | Stand S7 |
| --- | --- |
| „Extract CSR“ | ruhige Schaltfläche mit Dokument-Symbol im Kopf der Zertifikatsdetails, unter den Abzeichen |
| Dialog | Baustein `Dialog` in der neuen Breite `wide` (46 rem, Platz für 64 Zeichen PEM); oben „Taken over“ als Liste, darunter CSR oder `.cnf` in Mono auf versenkter Fläche mit Kopieren, „Download …“ und beim Befehl Umbruch nur zwischen Wörtern; Dateien behalten ihre Zeilen und scrollen seitlich; Hinweise als Statusmarken |
| Quellen-Links | Text „RFC 5280, 6.1.3“ in Akzentfarbe, immer unterstrichen (axe `link-in-text-block`: im Fließtext nicht nur über die Farbe), mit Symbol „extern“; Zusätze wie „(a)(1)“ als Text dahinter |
| Felder mit langen Beschriftungen | lange Bezeichner (gepunktete OIDs) brechen in der Beschriftungsspalte um, statt in den Wert zu laufen |

Screenshot-Tests: `app-csr-signed|csr-config|finding-links-*.png` in hell und
dunkel; im Bild mit CSR ist der PEM-Block maskiert, weil ECDSA-Signaturen bei
jedem Lauf anders ausfallen.

### Stand nach Sprint 8

Kein eigenes Mockup für den Hinweis „eingebettet“ (S-08-6). Er nutzt dasselbe
Seitenlayout wie der Hinweis ohne Secure Context; beide teilen sich jetzt
`StartBlockedPage` (Marke, Symbol in Warnfarbe, Titel, Erklärung, Fläche mit
dem Ausweg, Sprachwahl).

| Teil | Stand S8 |
| --- | --- |
| Hinweis „eingebettet“ | Symbol `Browsers`; Titel „PKI Inspector can’t run inside another page“; in der Fläche der Link „Open PKI Inspector directly“ mit Symbol „extern“, öffnet einen neuen Tab |
| About-Dialog | in der Fläche zum Datenschutz zusätzlich der Satz zum Host; unter den Feldern „Provided as is, without warranty …“ in Sekundärfarbe und Fußnotengröße |

Screenshot-Tests: `app-framed-*.png` in hell und dunkel; die App läuft dafür
ohne Sicherheits-Header im Frame einer anderen Seite.

### Stand nach Sprint 9

Kein eigenes Mockup (S-09-11). Neu sind zwei Bausteine in
`apps/web/src/components`, beide auf der Galerie-Seite „Controls“:

| Teil | Stand S9 |
| --- | --- |
| `Switch` | React Aria `SwitchField` mit `SwitchButton`; Spur 26 × 16 px, an in Akzentfarbe, die Beschriftung wird an dunkler und kräftiger, damit der Zustand nicht nur an der Farbe hängt; im dunklen Theme ein heller Knopf |
| `InfoPopover` | Info-Symbol wie die Icon-Buttons; Popover auf Fläche mit Trennlinie und Schatten, Überschrift, kurze Absätze in Fußnotengröße; Escape oder ein Klick daneben schließt es |
| Kopf der Befundliste | links Titel und Zählung, rechts Schalter „Precautionary checks“ mit Info-Symbol, dann der Filter |
| Statusmarken am Key | in den Details unter „Algorithm“ bzw. „Signature“ eine eigene Zeile mit Symbol und Kurztext, etwa „Chrome distrust from 15 Mar 2027“; ein Klick öffnet den Befund |
| Chain | am Knoten nach der Zeile mit Rolle und Algorithmus ein Symbol je Schweregrad (nur Fehler und Warnungen); sein Name nennt alle Gründe |
| „Extract CSR“ | Abschnitt „About the key“ mit den Befunden des Keys, dem Satz zum Fortschreiben und, ohne geladenen Key, dem Befehl für einen neuen Key auf P-384 |

Abweichung vom Plan: Der Info-Button heißt „Explain precautionary checks“
statt „About …“, damit er sich vom Button „About“ der Kopfleiste
unterscheidet, für Screenreader wie für Tests.

Screenshot-Tests: `app-precautionary-*.png`,
`app-precautionary-popover-*.png`, `app-details-algorithm-*.png` und
`app-csr-algorithm-*.png` in hell und dunkel; im Popover-Bild ist die Prüfzeit
maskiert. Alle übrigen App-Bilder sind neu aufgenommen, weil der Kopf der
Befundliste den Schalter trägt.

### Stand nach Sprint 10

Kein eigenes Mockup (S-10-6). Für ML-DSA kommen in den Details unter „Public
key“ zwei Zeilen dazu, gebaut aus `Fields`:

| Teil | Stand S10 |
| --- | --- |
| Algorithmus | Name des Parametersatzes („ML-DSA-65“) in Details, Chain, Liste und Key-Ansicht |
| „Security category“ | „3 of 5 (FIPS 204)“ |
| „Sizes“ | „Public key 1,952 bytes, signature 3,309 bytes“, Zahlen nach Sprache formatiert |
| „Extract CSR“ | ohne geladenen Key unter dem Befehl der Satz, dass `openssl req` für ML-DSA-Keys OpenSSL 3.5 oder neuer braucht |

Screenshot-Tests: `app-details-ml-dsa-*.png`, `app-chain-ml-dsa-mixed-*.png`
und `app-csr-ml-dsa-*.png` in hell und dunkel; im CSR-Bild ist der PEM-Block
maskiert, weil ML-DSA mit Zufallsanteil signiert.

## Live-Screens

Seit S6 kamen Ansichten ohne eigenes Mockup dazu. Die Galerie zeigt sie als
Live-Screens ab 12, in der Gruppe „Live screens“. Anders als die Mockups
01–11, die festhalten, wonach gebaut wurde, rendern sie die echte App mit der
echten Engine und ändern sich daher mit ihr:

- `LiveScreen` in `apps/web/design/live/` leert die Stores, installiert einen
  In-Memory-Client (`src/worker/inMemoryClient.ts`, derselbe wie in den
  Komponententests) und rendert `App`. Die Engine läuft dabei auf der Seite,
  nie im Worker; die App selbst nutzt diesen Client nie.
- Jeder Screen lädt Dateien aus dem Korpus (nur Testmaterial), prüft zum
  15.06.2027, 10:00 UTC und stellt seinen Zustand selbst her: Objekt wählen,
  Schalter setzen, Schaltfläche drücken, Feld ausfüllen, Bereich scrollen.
  Schaltflächen findet er über die UI-Texte der eingestellten Sprache, daher
  funktionieren alle Screens auch mit `?lang=de`.
- Ein per Skript ausgelöster Klick gilt für den Browser und für React Aria als
  Tastatureingabe; der Button, den ein Dialog fokussiert, zeigte dann einen
  Fokusring. Die Vorbereitung setzt den Fokus im Dialog deshalb ohne Ring
  neu, wie nach einem Mausklick.
- `data-live="ready"` markiert das Ende der Vorbereitung; darauf warten die
  Screenshot-Tests in `apps/web/e2e/visual/live.visual.ts`.

| Ansicht | aus | Eingaben aus `corpus/` | Hell | Dunkel |
| --- | --- | --- | --- | --- |
| 12 Server-Chain mit OpenSSL holen, Host ausgefüllt | S6 | – | [hell](../../apps/web/e2e/visual/__screenshots__/live-12-openssl-hint-light.png) | [dunkel](../../apps/web/e2e/visual/__screenshots__/live-12-openssl-hint-dark.png) |
| 13a CSR extrahieren, mit dem geladenen Key signiert | S7 | `broken/csr-mismatch`: `chain.pem`, `key.pem` | [hell](../../apps/web/e2e/visual/__screenshots__/live-13a-csr-signed-light.png) | [dunkel](../../apps/web/e2e/visual/__screenshots__/live-13a-csr-signed-dark.png) |
| 13b CSR extrahieren als OpenSSL-Konfiguration, mit „About the key“ | S7, S9 | `algorithms/ec-p256/chain.pem` | [hell](../../apps/web/e2e/visual/__screenshots__/live-13b-csr-config-light.png) | [dunkel](../../apps/web/e2e/visual/__screenshots__/live-13b-csr-config-dark.png) |
| 14 Befund mit Quellen, vorsorgliche Prüfung an | S9 | `algorithms/precautionary`: `chain.pem`, `ed25519.pem`, `rsa.pem` | [hell](../../apps/web/e2e/visual/__screenshots__/live-14-finding-sources-light.png) | [dunkel](../../apps/web/e2e/visual/__screenshots__/live-14-finding-sources-dark.png) |
| 15 Algorithmus-Marken in Details und Chain, vorsorgliche Prüfung an | S9 | `algorithms/ec-p256/chain.pem` | [hell](../../apps/web/e2e/visual/__screenshots__/live-15-algorithm-marks-light.png) | [dunkel](../../apps/web/e2e/visual/__screenshots__/live-15-algorithm-marks-dark.png) |
| 16 ML-DSA-Details und gemischte Chain | S10 | `algorithms/ml-dsa-mixed`: `chain-a.pem`, `chain-b.pem` | [hell](../../apps/web/e2e/visual/__screenshots__/live-16-ml-dsa-light.png) | [dunkel](../../apps/web/e2e/visual/__screenshots__/live-16-ml-dsa-dark.png) |
| 17a Startseite im Frame einer fremden Seite | S8 | – | [hell](../../apps/web/e2e/visual/__screenshots__/live-17a-framed-light.png) | [dunkel](../../apps/web/e2e/visual/__screenshots__/live-17a-framed-dark.png) |
| 17b Startseite ohne sicheren Kontext | S1, S8 | – | [hell](../../apps/web/e2e/visual/__screenshots__/live-17b-insecure-context-light.png) | [dunkel](../../apps/web/e2e/visual/__screenshots__/live-17b-insecure-context-dark.png) |
| 18 Über PKI Inspector | S1, S8, S9 | – | [hell](../../apps/web/e2e/visual/__screenshots__/live-18-about-light.png) | [dunkel](../../apps/web/e2e/visual/__screenshots__/live-18-about-dark.png) |

In 13a ist der PEM-Block maskiert (ECDSA signiert mit Zufallsanteil). Neuer
Live-Screen: ein
`LiveSetup` mit Eingaben und `prepare` in
`apps/web/design/screens/LiveScreens.tsx`, ein Eintrag in
`apps/web/design/pages/registry.ts` und in `live.visual.ts`, dann
`pnpm visual:update` und die Bilder ansehen.

## Galerie und Screenshot-Tests

```sh
pnpm design            # Galerie mit Hot Reload auf http://localhost:5174
pnpm visual            # Screenshots im Playwright-Container vergleichen
pnpm visual:update     # Baselines neu schreiben (Bilder prüfen, dann committen)
```

- Die Galerie ist ein eigener Vite-Einstieg (`apps/web/design/`), gebaut nach
  `apps/web/dist/design`, mit derselben CSP wie die App und nicht im Image.
  `?theme=light|dark` und `?lang=de|en` legen Darstellung und Sprache fest.
- Gruppen und Routen: „Foundations“ (`#/foundations/…`), „Components“
  (`#/components/…`, darunter seit dem Galerie-Update nach S10 die Seite
  „Chain“ mit dem Rückgrat), „Screens“ mit Referenz und Mockups 01–11 und
  „Live screens“ ab 12 (beide `#/screens/…`). Screens öffnen in voller
  Größe; zurück geht es mit dem Zurück-Knopf des Browsers. Beispiel:
  `http://localhost:5174/?theme=dark&lang=de#/screens/16-ml-dsa`.
- Baselines: die der Mockups sind die Bilder in `docs/design/mockups`, alle
  übrigen (Galerie-Seiten, Live-Screens, App) liegen neben den Tests in
  `apps/web/e2e/visual/__screenshots__`.
- Fußzeile und About-Dialog zeigen den Commit des Builds. Für die
  Screenshots bauen App und Galerie mit festem `APP_COMMIT=0123456789ab`
  (`playwright.visual.config.ts`), lokal wie in der CI; so ändern sich die
  Bilder nicht mit jedem Commit. Die Version wechselt mit jedem Release;
  das liegt unter der Toleranz, die Bilder dürfen bis zur nächsten echten
  Änderung die alte Version zeigen.
- Die Screenshot-Tests laufen immer im Image aus
  `apps/web/config/visual-image.ts`, lokal per Docker und in der CI als Job
  `visual`. Nur so stimmen Schriften und Kantenglättung auf allen Rechnern
  überein. Wird Playwright aktualisiert, muss das Image mitwandern; ein Test
  prüft das.
- `pnpm visual:update` schreibt ein Bild nur neu, wenn es um mehr als die
  Toleranz (0,2 % der Pixel) abweicht. Ein geändertes Wort in kleiner Schrift
  liegt darunter; dann das alte Bild löschen und neu erzeugen.
- Wer Bilder ändert, sieht sie vor dem Commit an. Zwei Fehler dieses Sprints
  fielen nur so auf: verschwindende Punkte in Hostnamen und ein Zweig des
  Rückgrats ohne Breite.
