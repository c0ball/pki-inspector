// SPDX-License-Identifier: Apache-2.0

/** A message, or plural forms selected with Intl.PluralRules via the `count` parameter. */
export type Message = string | { readonly one: string; readonly other: string };

/**
 * English user interface texts: the reference catalog (S-01-27). Every other
 * language must provide exactly these keys. Placeholders use `{name}`.
 */
export const messagesEn = {
  "app.name": "PKI Inspector",
  "app.tagline":
    "Inspect certificates, CSRs, chains and keys. All data stays in your browser.",
  "a11y.skipToContent": "Skip to main content",

  "preferences.language": "Language",
  "preferences.theme": "Theme",
  "preferences.theme.system": "System",
  "preferences.theme.light": "Light",
  "preferences.theme.dark": "Dark",
  "language.de": "Deutsch",
  "language.en": "English",

  "panel.input.title": "Input and inventory",
  "panel.input.empty": "Nothing loaded yet.",
  "panel.graph.title": "Chain graph",
  "panel.graph.empty":
    "The chain graph appears here once certificates are loaded.",
  "panel.details.title": "Details",
  "panel.details.empty": "Select an object to see its details.",
  "panel.findings.title": "Findings",
  "panel.findings.empty": "No findings.",

  "status.error": "Error",
  "status.warning": "Warning",
  "status.info": "Note",
  "status.ok": "Valid",
  "status.unverifiable": "Not checkable",
  "status.placeholder": "Missing",
  "status.expiring": "Expires soon",
  "status.privateKey": "Private key",

  "role.root": "Root",
  "role.intermediate": "Intermediate",
  "role.leaf": "Leaf",
  "role.csr": "CSR",
  "role.key": "Private key",
  "role.placeholder": "Missing issuer",

  "action.close": "Close",
  "action.dismiss": "Dismiss",
  "value.copy": "Copy {what}",
  "value.copied": "Copied",
  "value.copyFailed": "Could not copy",
  "value.numberFormat": "Number format",
  "value.hex": "Hex",
  "value.decimal": "Decimal",
  "value.unsafeChar": "Invisible character {code}, {name}",
  "value.unsafeSummary": {
    one: "Contains {count} invisible or direction-changing character. It is shown as a mark, not applied.",
    other:
      "Contains {count} invisible or direction-changing characters. They are shown as marks, not applied.",
  },
  "state.loading": "Analysing input…",

  "about.open": "About",
  "about.title": "About PKI Inspector",
  "about.version": "Version",
  "about.commit": "Commit",
  "about.license": "License",
  "about.licenseName": "Apache License 2.0",
  "about.source": "Source code",
  "about.thirdParty": "Third-party licenses",
  "about.privacy":
    "All data stays in your browser. The app sends nothing over the network and stores nothing except your language and theme.",
  "about.close": "Close",

  "insecure.title": "Secure connection required",
  "insecure.body":
    "PKI Inspector needs the browser’s cryptography interface (WebCrypto). Browsers only provide it on secure origins: HTTPS or localhost.",
  "insecure.fix":
    "Open the app over HTTPS or on localhost. If you host it yourself, put a TLS endpoint such as a reverse proxy in front of the container.",

  "engine.timeout":
    "The analysis of {names} was stopped after {seconds} seconds. The inventory has been cleared; please add the other inputs again.",
  "engine.crashed":
    "The analysis stopped unexpectedly. The inventory has been cleared.",
  "engine.dismiss": "Dismiss",
  "engine.quotedName": "“{name}”",
} as const satisfies Record<string, Message>;

export type MessageKey = keyof typeof messagesEn;
export type Messages = Readonly<Record<MessageKey, Message>>;
