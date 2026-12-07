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
  "panel.input.empty": "Nothing loaded yet",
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
  "role.certificate": "Certificate",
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

  "input.dropTitle": "Drop files here",
  "input.dropBody":
    "Certificates, CSRs, keys and bundles in PEM, DER, Base64 or PKCS#7, or a Vault response.",
  "input.chooseFiles": "Choose files",
  "input.addFiles": "Add files",
  "input.pasteLabel": "Or paste text",
  "input.pasteMore": "Paste text",
  "input.pastePlaceholder": "-----BEGIN CERTIFICATE----- or Vault output",
  "input.analyse": "Analyse",
  "input.pasteHint":
    "Ctrl+Enter or ⌘+Enter analyses the text. You can also paste anywhere in the app.",
  "input.privacy":
    "Everything stays in this tab. Nothing is uploaded, nothing is stored.",
  "input.dropActive": "Drop to add",
  "input.clearAll": "Clear all",
  "input.remove": "Remove {name}",
  "input.pastedFirst": "Pasted text",
  "input.pastedNext": "Pasted text {number}",
  "input.tooLarge": "{name} is larger than {limit} and was not read.",
  "input.folderSkipped": "{name} is a folder; add the files inside it instead.",
  "inventory.objects": "Objects",
  "inventory.parts": { one: "1 part", other: "{count} parts" },
  "inventory.summary.certificate": {
    one: "1 certificate",
    other: "{count} certificates",
  },
  "inventory.summary.caCertificate": {
    one: "1 CA certificate",
    other: "{count} CA certificates",
  },
  "inventory.summary.csr": { one: "1 CSR", other: "{count} CSRs" },
  "inventory.summary.privateKey": {
    one: "1 private key",
    other: "{count} private keys",
  },
  "inventory.summary.encryptedKey": {
    one: "1 encrypted private key",
    other: "{count} encrypted private keys",
  },
  "inventory.summary.nothing": "Nothing PKI Inspector can read",
  "inventory.keyTitle": "Private key loaded",
  "inventory.keyBody":
    "Used only to match certificates and CSRs. It stays in the analysis worker and is never shown, stored or exported.",
  "inventory.encryptedTitle": "Encrypted private key",
  "inventory.encryptedBody":
    "It is not decrypted, so it cannot be matched against certificates.",
  "inventory.repairedTitle": "Repaired",
  "container.pem": "PEM",
  "container.der": "DER",
  "container.base64": "Base64",
  "container.json": "JSON",
  "container.vault-json": "Vault JSON",
  "container.vault-table": "Vault CLI table",
  "container.pkcs7": "PKCS#7",
  "container.unknown": "Not recognised",
  "fragment.certificate": "Certificate",
  "fragment.caCertificate": "CA certificate",
  "fragment.csr": "CSR",
  "fragment.privateKey": "Private key",
  "fragment.encryptedKey": "Encrypted private key",
  "fragment.pkcs7": "PKCS#7 container",
  "fragment.pkcs12": "PKCS#12 store",
  "fragment.crl": "CRL",
  "fragment.publicKey": "Public key",
  "fragment.unrecognized": "Not recognised",
  "fragment.unreadable": "Not readable",
  "fragment.limit": "Limit reached",
  "location.whole": "whole input",
  "location.lines": "lines {start}–{end}",
  "location.line": "line {line}",
  "location.entry": "entry {number}",
  "location.block": "{path}, block {number}",
  "location.inPkcs7": "{parent}, entry {number}",
  "repair.escaped-newlines": "literal \\n replaced by line breaks",
  "repair.missing-line-breaks": "line breaks restored",
  "repair.whitespace": "spaces removed",
  "repair.line-length": "lines re-wrapped to 64 characters",
  "repair.padding": "Base64 padding added",
  "reason.binary-unknown": "binary data that is not DER",
  "reason.pem-label-unknown": "unknown PEM label",
  "reason.openssh-key": "an OpenSSH key",
  "reason.json-without-pki": "JSON without certificates or keys",
  "reason.text-without-pki": "text without PEM blocks",
  "reason.der-unknown": "DER of an unknown type",
  "reason.base64-invalid": "invalid Base64",
  "reason.pem-end-missing": "END line missing",
  "reason.der-truncated": "cut off",
  "reason.der-invalid": "invalid DER",
  "type.certificate": "certificate",
  "type.csr": "CSR",
  "type.crl": "CRL",
  "type.pkcs7": "PKCS#7",
  "type.pkcs12": "PKCS#12 store",
  "type.public-key": "public key",
  "type.private-key-pkcs1": "private key (PKCS#1)",
  "type.private-key-pkcs8": "private key (PKCS#8)",
  "type.private-key-sec1": "private key (SEC1)",
  "type.private-key-pkcs8-encrypted": "encrypted private key (PKCS#8)",
  "type.private-key-pem-encrypted": "encrypted private key",
  "type.unknown": "unknown object",
  "content.crl": "CRLs",
  "content.signed-data": "signed data",
  "limit.input-size": "input size",
  "limit.inventory-size": "size of the inventory",
  "limit.fragments": "number of parts",
  "limit.json-depth": "JSON nesting depth",
  "limit.nesting": "nesting of containers",
  "findings.what": "What happened",
  "findings.why": "Why it matters",
  "findings.fix": "How to fix it",
  "findings.source": "Source",
  "findings.count": { one: "1 finding", other: "{count} findings" },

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
