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
    what: "Recognised as {type} but not readable ({reason}). It starts with {firstBytes}.",
    why: "The object is damaged, usually cut off or changed while copying.",
    fix: "Copy or export the object again, as a whole and without editing it.",
  },
  "INPUT.NOT_YET_SUPPORTED": {
    title: "Recognised, not yet supported",
    what: "This part was recognised as {type}. PKI Inspector does not read it yet.",
    why: "PKCS#12, CRLs and lone public keys follow in a later version.",
    fix: "Add the certificates themselves, e.g. exported as PEM.",
  },
  "INPUT.PKCS7_EXTRA_CONTENT": {
    title: "PKCS#7 contains more than certificates",
    what: "Besides certificates, the PKCS#7 also contains {content}; only the certificates are read.",
    why: "Revocation lists and signed data are not analysed yet.",
    fix: "Nothing to do if you only need the certificates.",
  },
  "INPUT.LABEL_MISMATCH": {
    title: "PEM label does not match the content",
    what: "The block is labelled {label} but contains: {detected}. It is read by its content.",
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
  "INPUT.EXTENSION_UNREADABLE": {
    title: "Extension cannot be read",
    what: "The extension {oid} cannot be read ({reason}). Everything else in the object was read.",
    why: "Software that knows this extension may reject the object; if it is critical, every verifier must reject it.",
    fix: "Issue the object again. If a tool added the extension by hand, check its configuration.",
  },
  "SIG.INVALID": {
    title: "Signature does not match the issuer",
    what: "{issuer} matches as issuer of {child} by name or key identifier, but its key did not make the signature ({algorithm}).",
    why: "Clients cannot build a chain through this issuer; the certificate is rejected unless another issuer signed it.",
    fix: "Add the certificate that really issued it, usually the current intermediate after a CA rotation, or issue the certificate again.",
  },
  "SIG.SELF_INVALID": {
    title: "Self-signature is invalid",
    what: "{child} names itself as issuer, but its own key did not make the signature ({algorithm}).",
    why: "Path checks often skip the signature of a root, but a broken self-signature points to a damaged or wrongly built certificate.",
    fix: "Get the root again from its official source and compare the fingerprint.",
  },
  "SIG.UNSUPPORTED": {
    title: "Signature cannot be checked",
    what: "The signature of {child} uses {algorithm}, which this version cannot check ({reason}).",
    why: "Whether the signature is valid stays open; the chain is shown as far as it can be built.",
    fix: "Check this link with a tool that supports the algorithm, such as openssl verify.",
  },
  "SIG.CSR_INVALID": {
    title: "CSR signature is invalid",
    what: "The CSR {child} is not signed by the key it contains ({algorithm}).",
    why: "The signature proves that the requester holds the private key; a CA must reject such a request.",
    fix: "Create the CSR again with the matching private key.",
  },
  "CHAIN.ISSUER_MISSING": {
    title: "Issuer not in the inventory",
    what: "The issuer of {child} is missing: {expectedSubject}.",
    why: "Without it the chain stays incomplete; clients that do not have it themselves reject the certificate.",
    fix: "Add the intermediate certificate, for example from the CA or the AIA address {aia}, and deliver it with the certificate.",
  },
  "CHAIN.ROOT_MISSING": {
    title: "Root not in the inventory",
    what: "The chain ends at {child}; its issuer, probably the root, is missing: {expectedSubject}.",
    why: "Server bundles usually leave out the root, because clients bring their own. To check the whole chain here, the root is needed.",
    fix: "Add the root if you want to see the complete chain; for a server, leaving it out is fine.",
  },
  "CHAIN.NAME_MISMATCH": {
    title: "Issuer name does not match",
    what: "The key identifiers of {child} and {issuer} match, but the issuer name of the certificate ({issuerName}) differs from the subject of the issuer ({subjectName}).",
    why: "Clients build chains by name; they do not find this issuer, even though its key signed the certificate.",
    fix: "Issue the certificate again with the exact subject of the issuing CA as issuer name.",
  },
  "CHAIN.KEY_ID_MISMATCH": {
    title: "Key identifiers do not match",
    what: "{issuer} signed {child}, but the Authority Key ID of the certificate ({aki}) differs from the Subject Key ID of the issuer ({ski}).",
    why: "Many clients use the key identifier to pick the issuer and discard this one.",
    fix: "Issue the certificate again so that its Authority Key ID equals the Subject Key ID of the issuing CA.",
  },
  "CHAIN.NAME_ENCODING_DIFFERS": {
    title: "Names are encoded differently",
    what: "The issuer name of {child} equals the subject of {issuer}, but uses {childType} where the issuer uses {issuerType}.",
    why: "RFC 5280 compares names after normalisation, but some clients compare bytes and then do not find the issuer.",
    fix: "Issue the certificate again with the issuer name encoded exactly like the subject of the CA.",
  },
  "CHAIN.ORDER": {
    title: "Bundle in the wrong order",
    what: "In this bundle the issuer of a certificate comes before it, at {issuerAt}.",
    why: "TLS expects the leaf first, then each issuer; some servers and clients reject other orders.",
    fix: "Sort the bundle: leaf, then the intermediates up to the root.",
  },
  "CHAIN.UNRELATED_IN_BUNDLE": {
    title: "Certificate is not part of any path",
    what: "This certificate is in the bundle, but on no path of the bundle's leaf.",
    why: "Usually harmless, but it makes the bundle longer and often stems from an old or wrong export.",
    fix: "Remove it from the bundle if it is not needed.",
  },
  "CHAIN.MULTIPLE_PATHS": {
    title: "Several paths",
    what: "{child} has {count} possible paths, for example through a cross-certificate.",
    why: "Clients pick one path; which one depends on their trust store. The preferred path is marked.",
    fix: "Nothing to do if this is intended; check that the path your clients need is complete.",
  },
  "CHAIN.CYCLE": {
    title: "Certificates form a cycle",
    what: "{length} certificates issue each other in a cycle.",
    why: "Path building can loop; clients stop at their depth limit or reject the chain.",
    fix: "Check the cross-certificates involved and remove the one that closes the cycle.",
  },
  "VAULT.ISSUING_CA_NOT_ISSUER": {
    title: "issuing_ca did not issue the certificate",
    what: "The Vault response names {issuer} as issuing_ca, but it did not sign {child}.",
    why: "Clients that build the chain from issuing_ca get a chain that does not verify.",
    fix: "Use ca_chain instead, or set the issuer of the Vault role to the current CA, for example after a rotation.",
  },
  "CHAIN.DUPLICATE": {
    title: "Certificate appears twice in a bundle",
    what: "The same certificate appears again in the same bundle; first at {first}.",
    why: "Usually harmless, but it makes the bundle longer and points to a careless export.",
    fix: "Remove the repeated certificate from the bundle.",
  },
  "VALIDITY.EXPIRED": {
    title: "Certificate expired",
    what: "Expired at {notAfter}, {days} days before the check time.",
    why: "Clients reject an expired certificate; connections and signatures that rely on it fail.",
    fix: "Issue a new certificate and deploy it; check why the renewal did not run.",
  },
  "VALIDITY.NOT_YET_VALID": {
    title: "Certificate not yet valid",
    what: "Valid only from {notBefore}, {days} days after the check time.",
    why: "Clients reject the certificate until then. A wrong clock on the issuing or the checking system is a common cause.",
    fix: "Check the clocks involved, or wait until the start date; set a later check time to see the certificate as clients will then.",
  },
  "VALIDITY.EXPIRES_SOON": {
    title: "Certificate expires soon",
    what: "Expires at {notAfter}, in {days} days (threshold {threshold} days).",
    why: "Without renewal, connections fail once it expires.",
    fix: "Renew the certificate now and check that the renewal is automated.",
  },
  "MATCH.CSR_KEY_DIFFERS": {
    title: "CSR and certificate have different keys",
    what: "{child} ({csrKey}) and {issuer} ({certificateKey}) are compared, but their public keys differ.",
    why: "The certificate was not issued for this CSR; the private key of the CSR does not work with it.",
    fix: "Find the certificate issued for this CSR, or submit the CSR whose key the server really uses.",
  },
  "MATCH.SAN_MISSING": {
    title: "SAN from the CSR missing in the certificate",
    what: "The CSR {child} asks for {value}; the certificate {issuer} does not contain it.",
    why: "Clients that connect under this name get a name mismatch.",
    fix: "Check whether the CA allows the name (for Vault, allowed_domains of the role), then issue again.",
  },
  "MATCH.SAN_ADDED": {
    title: "SANs added by the CA",
    what: "The certificate {issuer} contains names the CSR {child} did not ask for: {names}.",
    why: "Usually harmless (Vault adds the CN as SAN); unexpected names widen where the certificate is valid.",
    fix: "If a name should not be there, check the role or profile of the CA.",
  },
  "MATCH.SUBJECT_CHANGED": {
    title: "The CA changed the subject",
    what: "Compared with the CSR {child}, the subject of {issuer} lost {removed} and gained {added}.",
    why: "CAs often keep only the CN. Software that reads other attributes, such as OU, sees different values.",
    fix: "If the attributes matter, check the role or profile of the CA (for Vault, ou and organization).",
  },
  "MATCH.EXTENSION_CHANGED": {
    title: "Extension differs from the CSR",
    what: "{oid} in {issuer}: {status}.",
    why: "The CA decides on extensions; the certificate may allow more or less than the CSR asked for.",
    fix: "If the difference matters, check the role or profile of the CA (for Vault, key_usage and ext_key_usage).",
  },
  "MATCH.KEY_UNMATCHED": {
    title: "Private key matches nothing",
    what: "No certificate and no CSR in the inventory has the public key of {child}.",
    why: "The key and the certificate in use may not belong together; a server with this pair fails the handshake.",
    fix: "Load the certificate or CSR that belongs to the key, or check that the right key file was taken.",
  },
  "MATCH.KEY_CHECK_UNAVAILABLE": {
    title: "Key cannot be compared",
    what: "{child} cannot be compared ({reason}).",
    why: "Whether it matches a certificate stays open.",
    fix: "Load the key without encryption, or compare it with openssl pkey -pubout and the certificate's public key.",
  },
  "ALG.CA_KEY_P256_DISTRUST": {
    title: "CA key on P-256: Chrome and Microsoft withdraw trust",
    what: "{child} ({role}) has an ECDSA key on P-256.",
    why: "Chrome stops trusting CA keys on P-256 in chains to publicly trusted roots on 15 March 2027 ({chrome}). Microsoft removes P-256 root certificates from Windows on 23 February 2027 and from Edge on 15 March 2027 ({microsoft}). Chrome does not block private PKIs, and the app cannot tell whether this chain leads to a publicly trusted root. Guidance as of {asOf}.",
    fix: "Move the CA to a key on P-384 or an RSA key of at least 3072 bits and reissue the certificates below it. For a publicly trusted CA, finish before the dates.",
  },
  "ALG.RSA_KEY_TOO_SMALL": {
    title: "RSA key below 2048 bits",
    what: "{child} has an RSA key with {bits} bits.",
    why: "Keys this short can be factored with enough computing power. The Baseline Requirements forbid them, and browsers and OpenSSL in its default settings reject them.",
    fix: "Create a new key with at least 3072 bits, or on P-384, and issue the certificate again.",
  },
  "ALG.SIGNATURE_SHA1": {
    title: "Signed with SHA-1 or MD5",
    what: "{child} is signed with {algorithm}.",
    why: "Collisions in SHA-1 and MD5 can be computed, so a forged certificate could carry a valid signature. The Baseline Requirements forbid such signatures, and browsers and current OpenSSL reject them.",
    fix: "Have the certificate or CSR signed again with SHA-256 or stronger.",
  },
  "ALG.KEY_UNDER_SUSPICION": {
    title: "Key on a curve under suspicion",
    what: "The key of {child} is on {curve}.",
    why: "The NSA asks operators to list every elliptic curve except P-384 and P-521, and EdDSA, for replacement now. Mozilla reports an advance in classical cryptanalysis of at least one widely deployed public-key method. Which curve is affected has not been disclosed, and no attack is public. Guidance as of {asOf}.",
    fix: "Plan a new key on P-384, or RSA with at least 3072 bits, for this certificate and its successors. In the long run, move to post-quantum signatures such as ML-DSA.",
  },
  "ALG.QUANTUM_DEADLINE": {
    title: "Valid beyond the NIST deadline for classical keys",
    what: "{child} is valid until {notAfter}, beyond the end of {deadline}.",
    why: "NIST IR 8547 deprecates RSA, ECDSA and EdDSA after 2030 and disallows them after 2035, because a quantum computer could break them. Guidance as of {asOf}.",
    fix: "Limit new certificates to the deadline, or plan the move to post-quantum signatures such as ML-DSA.",
  },
} as const satisfies Record<FindingCode, FindingText>;
