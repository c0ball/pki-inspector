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
