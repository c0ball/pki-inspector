// SPDX-License-Identifier: Apache-2.0
import type { FindingCode } from "./catalog.ts";
import type { FindingText } from "./types.ts";

/**
 * English finding texts: the reference catalog every other language must
 * match. Placeholders in braces are filled from the finding's parameters.
 */
export const findingTextsEn = {
  "INPUT.REPAIRED": {
    title: "Input repaired",
    what: "The block could only be read after a repair: {repairs}.",
    why: "Tolerant tools read it anyway; strict ones such as some TLS libraries and Java keystores reject it.",
    fix: "Export the object again, or keep the PEM block as it is with real line breaks of 64 characters.",
  },
  "INPUT.UNRECOGNIZED": {
    title: "Content not recognised",
    what: "This part is not a certificate, CSR, key or bundle ({reason}). It starts with {firstBytes}.",
    why: "Nothing from this part is analysed.",
    fix: "Check that you added the right file or field. SSH keys and PGP keys are not X.509 objects.",
  },
  "INPUT.UNREADABLE": {
    title: "Content cannot be read",
    what: "The {type} was recognised but cannot be read ({reason}). It starts with {firstBytes}.",
    why: "The object is damaged, usually cut off or changed while copying.",
    fix: "Copy or export the object again, as a whole and without editing it.",
  },
  "INPUT.NOT_YET_SUPPORTED": {
    title: "Recognised, not yet supported",
    what: "This part is a {type}. PKI Inspector recognises it but does not read it yet.",
    why: "PKCS#12, CRLs and lone public keys follow in a later version.",
    fix: "Add the certificates themselves, e.g. exported as PEM.",
  },
  "INPUT.PKCS7_EXTRA_CONTENT": {
    title: "PKCS#7 contains more than certificates",
    what: "Besides certificates, the PKCS#7 contains {content}; only the certificates are read.",
    why: "Revocation lists and signed data are not analysed yet.",
    fix: "Nothing to do if you only need the certificates.",
  },
  "INPUT.LABEL_MISMATCH": {
    title: "PEM label does not match the content",
    what: "The block is labelled {label} but contains a {detected}. It is read as its content.",
    why: "Strict tools trust the label and fail on such blocks.",
    fix: "Relabel the block or export it again with the right type.",
  },
  "INPUT.PRIVATE_KEY": {
    title: "Input contains a private key",
    what: "Private keys in this input: {count}. They are used only to match certificates and CSRs.",
    why: "A private key must stay secret. It stays in the analysis worker and is never shown, stored or sent.",
    fix: "Share outputs with others only without the private key; with Vault, leave out the private_key field.",
  },
  "INPUT.ENCRYPTED_KEY": {
    title: "Encrypted private key",
    what: "Encrypted private keys in this input: {count}. They are not decrypted.",
    why: "Without the password the key cannot be matched against certificates.",
    fix: "To match it, add the key unencrypted. It stays in your browser.",
  },
  "INPUT.LIMIT_EXCEEDED": {
    title: "Input exceeds a limit",
    what: "The input exceeds the limit for {limit} ({value}). The part beyond it is not analysed.",
    why: "Limits protect the app from damaged or hostile inputs that would hang it.",
    fix: "Split the input, or add only the certificates you need.",
  },
  "CHAIN.DUPLICATE": {
    title: "Certificate appears twice in a bundle",
    what: "The same certificate appears again in the same bundle; first at {first}.",
    why: "Usually harmless, but it makes the bundle longer and points to a careless export.",
    fix: "Remove the repeated certificate from the bundle.",
  },
} as const satisfies Record<FindingCode, FindingText>;
