// SPDX-License-Identifier: Apache-2.0
import type { Messages } from "./messages.en.ts";

/** German user interface texts. Missing or extra keys fail the type check. */
export const messagesDe = {
  "app.name": "PKI Inspector",
  "app.tagline":
    "Zertifikate, CSRs, Chains und Keys verstehen. Alle Daten bleiben in deinem Browser.",
  "a11y.skipToContent": "Zum Inhalt springen",

  "preferences.language": "Sprache",
  "preferences.theme": "Darstellung",
  "preferences.theme.system": "System",
  "preferences.theme.light": "Hell",
  "preferences.theme.dark": "Dunkel",
  "language.de": "Deutsch",
  "language.en": "English",

  "panel.input.title": "Eingabe und Bestand",
  "panel.input.empty": "Noch nichts geladen.",
  "panel.graph.title": "Chain-Graph",
  "panel.graph.empty":
    "Der Chain-Graph erscheint hier, sobald Zertifikate geladen sind.",
  "panel.details.title": "Details",
  "panel.details.empty": "Wähle ein Objekt aus, um seine Details zu sehen.",
  "panel.findings.title": "Befunde",
  "panel.findings.empty": "Keine Befunde.",

  "status.error": "Fehler",
  "status.warning": "Warnung",
  "status.info": "Hinweis",
  "status.ok": "Gültig",
  "status.unverifiable": "Nicht prüfbar",
  "status.placeholder": "Fehlt",
  "status.expiring": "Läuft bald ab",
  "status.privateKey": "Private Key",

  "role.root": "Root",
  "role.intermediate": "Intermediate",
  "role.leaf": "Leaf",
  "role.csr": "CSR",
  "role.key": "Private Key",
  "role.placeholder": "Fehlender Aussteller",

  "action.close": "Schließen",
  "action.dismiss": "Ausblenden",
  "value.copy": "{what} kopieren",
  "value.copied": "Kopiert",
  "value.copyFailed": "Kopieren nicht möglich",
  "value.numberFormat": "Zahlenformat",
  "value.hex": "Hex",
  "value.decimal": "Dezimal",
  "value.unsafeChar": "Unsichtbares Zeichen {code}, {name}",
  "value.unsafeSummary": {
    one: "Enthält {count} unsichtbares oder richtungsänderndes Zeichen. Es wird als Marke gezeigt, nicht ausgeführt.",
    other:
      "Enthält {count} unsichtbare oder richtungsändernde Zeichen. Sie werden als Marken gezeigt, nicht ausgeführt.",
  },
  "state.loading": "Eingabe wird analysiert …",

  "about.open": "Über",
  "about.title": "Über PKI Inspector",
  "about.version": "Version",
  "about.commit": "Commit",
  "about.license": "Lizenz",
  "about.licenseName": "Apache License 2.0",
  "about.source": "Quellcode",
  "about.thirdParty": "Lizenzen von Drittanbietern",
  "about.privacy":
    "Alle Daten bleiben in deinem Browser. Die App sendet nichts über das Netzwerk und speichert nur Sprache und Darstellung.",
  "about.close": "Schließen",

  "insecure.title": "Sichere Verbindung erforderlich",
  "insecure.body":
    "PKI Inspector braucht die Kryptografie-Schnittstelle des Browsers (WebCrypto). Browser stellen sie nur auf sicheren Ursprüngen bereit: HTTPS oder localhost.",
  "insecure.fix":
    "Öffne die App über HTTPS oder auf localhost. Wenn du sie selbst betreibst, setze einen TLS-Endpunkt wie einen Reverse Proxy vor den Container.",

  "engine.timeout":
    "Die Analyse von {names} wurde nach {seconds} Sekunden abgebrochen. Der Bestand wurde geleert; bitte füge die übrigen Eingaben erneut hinzu.",
  "engine.crashed":
    "Die Analyse wurde unerwartet beendet. Der Bestand wurde geleert.",
  "engine.dismiss": "Schließen",
  "engine.quotedName": "„{name}“",
} as const satisfies Messages;
