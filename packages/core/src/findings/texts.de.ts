// SPDX-License-Identifier: Apache-2.0
import type { FindingCode } from "./catalog.ts";
import type { FindingText } from "./types.ts";

/** German finding texts. Missing or extra codes fail the type check. */
export const findingTextsDe = {
  "INPUT.REPAIRED": {
    title: "Eingabe repariert",
    what: "Der Block ließ sich erst nach einer Reparatur lesen: {repairs}.",
    why: "Tolerante Werkzeuge lesen ihn trotzdem; strenge wie manche TLS-Bibliotheken und Java-Keystores lehnen ihn ab.",
    fix: "Das Objekt neu exportieren oder den PEM-Block unverändert mit echten Zeilenumbrüchen nach 64 Zeichen übernehmen.",
  },
  "INPUT.UNRECOGNIZED": {
    title: "Inhalt nicht erkannt",
    what: "Dieser Teil ist kein Zertifikat, CSR, Key oder Bundle ({reason}). Er beginnt mit {firstBytes}.",
    why: "Aus diesem Teil wird nichts analysiert.",
    fix: "Prüfen, ob die richtige Datei oder das richtige Feld eingefügt wurde. SSH- und PGP-Keys sind keine X.509-Objekte.",
  },
  "INPUT.UNREADABLE": {
    title: "Inhalt nicht lesbar",
    what: "Erkannt als {type}, aber nicht lesbar ({reason}). Der Inhalt beginnt mit {firstBytes}.",
    why: "Das Objekt ist beschädigt, meist beim Kopieren abgeschnitten oder verändert.",
    fix: "Das Objekt vollständig und unverändert neu kopieren oder exportieren.",
  },
  "INPUT.NOT_YET_SUPPORTED": {
    title: "Erkannt, noch nicht unterstützt",
    what: "Dieser Teil wurde erkannt als {type}. PKI Inspector liest ihn noch nicht.",
    why: "PKCS#12, CRLs und einzelne Public Keys folgen in einer späteren Version.",
    fix: "Die Zertifikate selbst hinzufügen, z. B. als PEM exportiert.",
  },
  "INPUT.PKCS7_EXTRA_CONTENT": {
    title: "PKCS#7 enthält mehr als Zertifikate",
    what: "Neben Zertifikaten enthält das PKCS#7 auch {content}; gelesen werden nur die Zertifikate.",
    why: "Sperrlisten und signierte Daten werden noch nicht analysiert.",
    fix: "Nichts zu tun, wenn nur die Zertifikate gebraucht werden.",
  },
  "INPUT.LABEL_MISMATCH": {
    title: "PEM-Label passt nicht zum Inhalt",
    what: "Der Block trägt das Label {label}, enthält aber: {detected}. Gelesen wird nach Inhalt.",
    why: "Strenge Werkzeuge verlassen sich auf das Label und scheitern an solchen Blöcken.",
    fix: "Das Label korrigieren oder den Block mit dem richtigen Typ neu exportieren.",
  },
  "INPUT.PRIVATE_KEY": {
    title: "Eingabe enthält einen Private Key",
    what: "Private Keys in dieser Eingabe: {count}. Sie werden nur für den Abgleich mit Zertifikaten und CSRs genutzt.",
    why: "Ein Private Key muss geheim bleiben. Er bleibt im Analyse-Worker und wird nie angezeigt, gespeichert oder gesendet.",
    fix: "Ausgaben nur ohne Private Key weitergeben; bei Vault das Feld private_key weglassen.",
  },
  "INPUT.ENCRYPTED_KEY": {
    title: "Verschlüsselter Private Key",
    what: "Verschlüsselte Private Keys in dieser Eingabe: {count}. Sie werden nicht entschlüsselt.",
    why: "Ohne Passwort lässt sich der Key nicht mit Zertifikaten abgleichen.",
    fix: "Für den Abgleich den Key unverschlüsselt hinzufügen. Er bleibt in deinem Browser.",
  },
  "INPUT.LIMIT_EXCEEDED": {
    title: "Eingabe überschreitet eine Grenze",
    what: "Die Eingabe überschreitet die Grenze für {limit} ({value}). Der Teil darüber hinaus wird nicht analysiert.",
    why: "Die Grenzen schützen die App vor beschädigten oder feindlichen Eingaben, die sie aufhängen würden.",
    fix: "Die Eingabe aufteilen oder nur die benötigten Zertifikate hinzufügen.",
  },
  "INPUT.EXTENSION_UNREADABLE": {
    title: "Erweiterung nicht lesbar",
    what: "Die Erweiterung {oid} lässt sich nicht lesen ({reason}). Alles andere im Objekt wurde gelesen.",
    why: "Software, die diese Erweiterung kennt, lehnt das Objekt womöglich ab; ist sie kritisch, muss jede Prüfung es ablehnen.",
    fix: "Das Objekt neu ausstellen. Hat ein Werkzeug die Erweiterung von Hand ergänzt, dessen Konfiguration prüfen.",
  },
  "SIG.INVALID": {
    title: "Signatur passt nicht zum Aussteller",
    what: "{issuer} passt nach Name oder Key-ID als Aussteller von {child}, aber sein Key hat die Signatur nicht erstellt ({algorithm}).",
    why: "Clients können über diesen Aussteller keine Chain bauen; das Zertifikat wird abgelehnt, wenn kein anderer Aussteller es signiert hat.",
    fix: "Das Zertifikat ergänzen, das es wirklich ausgestellt hat, meist das aktuelle Intermediate nach einer CA-Rotation, oder das Zertifikat neu ausstellen.",
  },
  "SIG.SELF_INVALID": {
    title: "Selbstsignatur ungültig",
    what: "{child} nennt sich selbst als Aussteller, aber sein eigener Key hat die Signatur nicht erstellt ({algorithm}).",
    why: "Pfadprüfungen prüfen die Signatur einer Root oft nicht, eine kaputte Selbstsignatur deutet aber auf ein beschädigtes oder falsch gebautes Zertifikat.",
    fix: "Die Root erneut aus ihrer offiziellen Quelle beziehen und den Fingerprint vergleichen.",
  },
  "SIG.UNSUPPORTED": {
    title: "Signatur nicht prüfbar",
    what: "Die Signatur von {child} nutzt {algorithm}, das diese Version nicht prüfen kann ({reason}).",
    why: "Ob die Signatur gültig ist, bleibt offen; die Chain wird so weit gezeigt, wie sie sich bauen lässt.",
    fix: "Dieses Glied mit einem Werkzeug prüfen, das den Algorithmus kennt, etwa openssl verify.",
  },
  "SIG.CSR_INVALID": {
    title: "CSR-Signatur ungültig",
    what: "Der CSR {child} ist nicht mit dem Key signiert, den er enthält ({algorithm}).",
    why: "Die Signatur belegt, dass der Antragsteller den Private Key besitzt; eine CA muss einen solchen Antrag ablehnen.",
    fix: "Den CSR mit dem passenden Private Key neu erzeugen.",
  },
  "CHAIN.ISSUER_MISSING": {
    title: "Aussteller fehlt im Bestand",
    what: "Der Aussteller von {child} fehlt: {expectedSubject}.",
    why: "Ohne ihn bleibt die Chain unvollständig; Clients, die ihn nicht selbst haben, lehnen das Zertifikat ab.",
    fix: "Das Zwischenzertifikat ergänzen, etwa von der CA oder über die AIA-Adresse {aia}, und mit dem Zertifikat ausliefern.",
  },
  "CHAIN.ROOT_MISSING": {
    title: "Root fehlt im Bestand",
    what: "Die Chain endet bei {child}; dessen Aussteller, vermutlich die Root, fehlt: {expectedSubject}.",
    why: "Server-Bundles lassen die Root meist weg, weil Clients ihre eigene mitbringen. Um die ganze Chain hier zu prüfen, braucht es die Root.",
    fix: "Die Root ergänzen, um die vollständige Chain zu sehen; für einen Server darf sie fehlen.",
  },
  "CHAIN.NAME_MISMATCH": {
    title: "Name des Ausstellers passt nicht",
    what: "Die Key-IDs von {child} und {issuer} passen, aber der Issuer-Name des Zertifikats ({issuerName}) weicht vom Subject des Ausstellers ab ({subjectName}).",
    why: "Clients bauen Chains über den Namen; sie finden diesen Aussteller nicht, obwohl sein Key das Zertifikat signiert hat.",
    fix: "Das Zertifikat mit dem genauen Subject der ausstellenden CA als Issuer-Name neu ausstellen.",
  },
  "CHAIN.KEY_ID_MISMATCH": {
    title: "Key-IDs passen nicht",
    what: "{issuer} hat {child} signiert, aber die Authority Key ID des Zertifikats ({aki}) weicht von der Subject Key ID des Ausstellers ab ({ski}).",
    why: "Viele Clients wählen den Aussteller über die Key-ID und verwerfen diesen.",
    fix: "Das Zertifikat so neu ausstellen, dass die Authority Key ID der Subject Key ID der ausstellenden CA entspricht.",
  },
  "CHAIN.NAME_ENCODING_DIFFERS": {
    title: "Namen unterschiedlich kodiert",
    what: "Der Issuer-Name von {child} entspricht dem Subject von {issuer}, nutzt aber {childType}, wo der Aussteller {issuerType} nutzt.",
    why: "RFC 5280 vergleicht Namen normalisiert, manche Clients vergleichen aber Bytes und finden den Aussteller dann nicht.",
    fix: "Das Zertifikat mit genau so kodiertem Issuer-Namen wie im Subject der CA neu ausstellen.",
  },
  "CHAIN.ORDER": {
    title: "Bundle in falscher Reihenfolge",
    what: "In diesem Bundle steht der Aussteller eines Zertifikats davor, bei {issuerAt}.",
    why: "TLS erwartet erst das Leaf, dann jeden Aussteller; manche Server und Clients lehnen andere Reihenfolgen ab.",
    fix: "Das Bundle sortieren: Leaf, dann die Intermediates bis zur Root.",
  },
  "CHAIN.UNRELATED_IN_BUNDLE": {
    title: "Zertifikat gehört zu keinem Pfad",
    what: "Dieses Zertifikat steht im Bundle, aber auf keinem Pfad des Leafs aus dem Bundle.",
    why: "Meist harmlos, macht das Bundle aber länger und stammt oft aus einem alten oder falschen Export.",
    fix: "Aus dem Bundle entfernen, wenn es nicht gebraucht wird.",
  },
  "CHAIN.MULTIPLE_PATHS": {
    title: "Mehrere Pfade",
    what: "{child} hat {count} mögliche Pfade, etwa über ein Cross-Zertifikat.",
    why: "Clients wählen einen Pfad; welchen, hängt von ihrem Trust Store ab. Der bevorzugte Pfad ist markiert.",
    fix: "Nichts zu tun, wenn das gewollt ist; prüfen, dass der Pfad vollständig ist, den die Clients brauchen.",
  },
  "CHAIN.CYCLE": {
    title: "Zertifikate bilden einen Zyklus",
    what: "{length} Zertifikate stellen einander im Kreis aus.",
    why: "Der Pfadbau kann sich im Kreis drehen; Clients brechen an ihrer Tiefengrenze ab oder lehnen die Chain ab.",
    fix: "Die beteiligten Cross-Zertifikate prüfen und das entfernen, das den Kreis schließt.",
  },
  "VAULT.ISSUING_CA_NOT_ISSUER": {
    title: "issuing_ca hat das Zertifikat nicht ausgestellt",
    what: "Die Vault-Antwort nennt {issuer} als issuing_ca, aber es hat {child} nicht signiert.",
    why: "Clients, die die Chain aus issuing_ca bauen, erhalten eine Chain, die sich nicht prüfen lässt.",
    fix: "Stattdessen ca_chain nutzen oder den Aussteller der Vault-Rolle auf die aktuelle CA setzen, etwa nach einer Rotation.",
  },
  "CHAIN.DUPLICATE": {
    title: "Zertifikat steht doppelt im Bundle",
    what: "Dasselbe Zertifikat steht im selben Bundle noch einmal; zuerst bei {first}.",
    why: "Meist harmlos, macht das Bundle aber länger und deutet auf einen nachlässigen Export.",
    fix: "Das wiederholte Zertifikat aus dem Bundle entfernen.",
  },
  "VALIDITY.EXPIRED": {
    title: "Zertifikat abgelaufen",
    what: "Abgelaufen am {notAfter}, {days} Tage vor dem Prüfzeitpunkt.",
    why: "Clients lehnen ein abgelaufenes Zertifikat ab; Verbindungen und Signaturen, die darauf beruhen, scheitern.",
    fix: "Ein neues Zertifikat ausstellen und einspielen; prüfen, warum die Erneuerung nicht lief.",
  },
  "VALIDITY.NOT_YET_VALID": {
    title: "Zertifikat noch nicht gültig",
    what: "Gültig erst ab {notBefore}, {days} Tage nach dem Prüfzeitpunkt.",
    why: "Bis dahin lehnen Clients das Zertifikat ab. Häufige Ursache ist eine falsche Uhr beim ausstellenden oder prüfenden System.",
    fix: "Die beteiligten Uhren prüfen oder bis zum Beginn warten; ein späterer Prüfzeitpunkt zeigt, wie Clients das Zertifikat dann sehen.",
  },
  "VALIDITY.EXPIRES_SOON": {
    title: "Zertifikat läuft bald ab",
    what: "Läuft am {notAfter} ab, in {days} Tagen (Schwelle {threshold} Tage).",
    why: "Ohne Erneuerung scheitern Verbindungen, sobald es abläuft.",
    fix: "Das Zertifikat jetzt erneuern und prüfen, ob die Erneuerung automatisch läuft.",
  },
} as const satisfies Record<FindingCode, FindingText>;
