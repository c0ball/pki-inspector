// SPDX-License-Identifier: Apache-2.0
/**
 * A small builder for certificates and CSRs with full control over the bytes
 * (S-03-18, S-03-19): every string type, broken extensions, algorithms
 * outside WebCrypto. Signatures are real (node:crypto, backed by OpenSSL),
 * so S4 can verify them later.
 */
import {
  constants,
  createHash,
  createPrivateKey,
  createPublicKey,
  sign,
  type KeyObject,
} from "node:crypto";
import { readFileSync } from "node:fs";
import { children, readTlv } from "./der.ts";
import { keyPath } from "./paths.ts";

/* ------------------------------------------------------------- DER */

function length(value: number): number[] {
  if (value < 0x80) {
    return [value];
  }
  const bytes: number[] = [];
  for (let rest = value; rest > 0; rest = Math.floor(rest / 256)) {
    bytes.unshift(rest % 256);
  }
  return [0x80 | bytes.length, ...bytes];
}

export function tlv(tag: number, ...parts: readonly Uint8Array[]): Uint8Array {
  const body = Buffer.concat(parts);
  return Uint8Array.from([tag, ...length(body.length), ...body]);
}

const text = (value: string): Uint8Array => new TextEncoder().encode(value);
const latin1 = (value: string): Uint8Array =>
  Uint8Array.from(Buffer.from(value, "latin1"));

export const seq = (...parts: Uint8Array[]) => tlv(0x30, ...parts);
export const set = (...parts: Uint8Array[]) => tlv(0x31, ...parts);
/** Constructed context tag [n] (EXPLICIT or constructed IMPLICIT). */
export const ctx = (tag: number, ...parts: Uint8Array[]) =>
  tlv(0xa0 | tag, ...parts);
/** Primitive context tag [n] (IMPLICIT). */
export const prim = (tag: number, data: Uint8Array) => tlv(0x80 | tag, data);
export const bool = (value: boolean) =>
  tlv(0x01, Uint8Array.of(value ? 0xff : 0));
export const nul = () => Uint8Array.of(0x05, 0x00);
export const octet = (data: Uint8Array) => tlv(0x04, data);
export const bits = (data: Uint8Array, unused = 0) =>
  tlv(0x03, Uint8Array.of(unused), data);
export const utf8 = (value: string) => tlv(0x0c, text(value));
export const printable = (value: string) => tlv(0x13, latin1(value));
export const t61 = (value: string) => tlv(0x14, latin1(value));
export const ia5 = (value: string) => tlv(0x16, latin1(value));
export const bmp = (value: string) =>
  tlv(0x1e, Uint8Array.from(Buffer.from(value, "utf16le").swap16()));
export const utc = (value: string) => tlv(0x17, latin1(value));
export const generalized = (value: string) => tlv(0x18, latin1(value));

/** INTEGER from hex digits (two's complement as given). */
export function integerHex(hex: string): Uint8Array {
  const data = Uint8Array.from(
    Buffer.from(hex.length % 2 === 0 ? hex : `0${hex}`, "hex"),
  );
  return tlv(0x02, (data[0] ?? 0) & 0x80 ? Uint8Array.of(0, ...data) : data);
}

export const integer = (value: number) => integerHex(value.toString(16));

export function oid(dotted: string): Uint8Array {
  const [first = 0, second = 0, ...rest] = dotted.split(".").map(Number);
  const out: number[] = [];
  for (const arc of [first * 40 + second, ...rest]) {
    const digits: number[] = [];
    let value = arc;
    do {
      digits.unshift(value % 128);
      value = Math.floor(value / 128);
    } while (value > 0);
    digits.forEach((digit, index) =>
      out.push(index < digits.length - 1 ? digit | 0x80 : digit),
    );
  }
  return tlv(0x06, Uint8Array.from(out));
}

/* ------------------------------------------------------------ names */

export const ATTR = {
  C: "2.5.4.6",
  ST: "2.5.4.8",
  L: "2.5.4.7",
  O: "2.5.4.10",
  OU: "2.5.4.11",
  CN: "2.5.4.3",
  serialNumber: "2.5.4.5",
  DC: "0.9.2342.19200300.100.1.25",
  E: "1.2.840.113549.1.9.1",
} as const;

/** A name from RDNs in encoding order; an RDN with several values is multi-valued. */
export function name(
  ...rdns: (readonly (readonly [string, Uint8Array])[])[]
): Uint8Array {
  return seq(
    ...rdns.map((rdn) =>
      set(...rdn.map(([type, value]) => seq(oid(type), value))),
    ),
  );
}

/** The common case: one value per RDN, encoded as UTF8String. */
export function simpleName(
  ...values: (readonly [string, string])[]
): Uint8Array {
  return name(
    ...values.map(([type, value]) => [
      [type, type === ATTR.C ? printable(value) : utf8(value)] as const,
    ]),
  );
}

/* ------------------------------------------------------------- keys */

export function loadKey(file: string): KeyObject {
  return createPrivateKey(readFileSync(keyPath(file), "utf8"));
}

export function spkiOf(key: KeyObject): Uint8Array {
  return new Uint8Array(
    createPublicKey(key).export({ type: "spki", format: "der" }),
  );
}

/** RFC 5280, 4.2.1.2 method 1: SHA-1 of the subjectPublicKey bits. */
export function keyIdOf(spki: Uint8Array): Uint8Array {
  const [, bitString] = children(spki, readTlv(spki, 0));
  if (bitString === undefined) {
    throw new Error("SPKI without a key");
  }
  const keyBits = spki.subarray(bitString.contentStart + 1, bitString.end);
  return Uint8Array.from(createHash("sha1").update(keyBits).digest());
}

/* ---------------------------------------------------------- signing */

export interface Signer {
  readonly key: KeyObject;
  /** AlgorithmIdentifier of the signature. */
  readonly algorithm: Uint8Array;
  sign(tbs: Uint8Array): Uint8Array;
}

const SIG = {
  "rsa-sha1": "1.2.840.113549.1.1.5",
  "rsa-sha256": "1.2.840.113549.1.1.11",
  "rsa-sha384": "1.2.840.113549.1.1.12",
  "rsa-sha512": "1.2.840.113549.1.1.13",
  pss: "1.2.840.113549.1.1.10",
  "ecdsa-sha1": "1.2.840.10045.4.1",
  "ecdsa-sha256": "1.2.840.10045.4.3.2",
  "ecdsa-sha384": "1.2.840.10045.4.3.3",
  "ecdsa-sha512": "1.2.840.10045.4.3.4",
  "dsa-sha256": "2.16.840.1.101.3.4.3.2",
  ed25519: "1.3.101.112",
  ed448: "1.3.101.113",
  // RFC 9881 (sprint 10): pure ML-DSA, the AlgorithmIdentifier without parameters.
  "ml-dsa-44": "2.16.840.1.101.3.4.3.17",
  "ml-dsa-65": "2.16.840.1.101.3.4.3.18",
  "ml-dsa-87": "2.16.840.1.101.3.4.3.19",
} as const;

const HASH_OID = {
  sha256: "2.16.840.1.101.3.4.2.1",
  sha384: "2.16.840.1.101.3.4.2.2",
  sha512: "2.16.840.1.101.3.4.2.3",
} as const;

export type Hash = keyof typeof HASH_OID;
/** SHA-1 only for signatures that must be reported as weak (sprint 9). */
export type SignatureHash = Hash | "sha1";

/** RSASSA-PSS-params with the given hash, MGF1 over the same hash and salt = hash length. */
export function pssParams(hash: Hash): Uint8Array {
  const saltLength = { sha256: 32, sha384: 48, sha512: 64 }[hash];
  return seq(
    ctx(0, seq(oid(HASH_OID[hash]))),
    ctx(1, seq(oid("1.2.840.113549.1.1.8"), seq(oid(HASH_OID[hash])))),
    ctx(2, integer(saltLength)),
  );
}

/** A signer for the key type, with an explicit hash and RSA padding. */
export function signer(
  key: KeyObject,
  options: { readonly hash?: SignatureHash; readonly pss?: boolean } = {},
): Signer {
  const hash = options.hash ?? "sha256";
  switch (key.asymmetricKeyType) {
    case "rsa":
    case "rsa-pss":
      if (options.pss === true || key.asymmetricKeyType === "rsa-pss") {
        if (hash === "sha1") {
          throw new Error("RSASSA-PSS with SHA-1 is not generated");
        }
        const saltLength = { sha256: 32, sha384: 48, sha512: 64 }[hash];
        return {
          key,
          algorithm: seq(oid(SIG.pss), pssParams(hash)),
          sign: (tbs) =>
            sign(hash, tbs, {
              key,
              padding: constants.RSA_PKCS1_PSS_PADDING,
              saltLength,
            }),
        };
      }
      return {
        key,
        algorithm: seq(oid(SIG[`rsa-${hash}`]), nul()),
        sign: (tbs) => sign(hash, tbs, key),
      };
    case "ec":
      return {
        key,
        algorithm: seq(oid(SIG[`ecdsa-${hash}`])),
        sign: (tbs) => sign(hash, tbs, key),
      };
    case "dsa":
      return {
        key,
        algorithm: seq(oid(SIG["dsa-sha256"])),
        sign: (tbs) => sign("sha256", tbs, key),
      };
    case "ed25519":
      return {
        key,
        algorithm: seq(oid(SIG.ed25519)),
        sign: (tbs) => sign(null, tbs, key),
      };
    case "ed448":
      return {
        key,
        algorithm: seq(oid(SIG.ed448)),
        sign: (tbs) => sign(null, tbs, key),
      };
    case "ml-dsa-44":
    case "ml-dsa-65":
    case "ml-dsa-87": {
      const algorithm = SIG[key.asymmetricKeyType];
      return {
        key,
        algorithm: seq(oid(algorithm)),
        // node:crypto signs pure ML-DSA with an empty context.
        sign: (tbs) => sign(null, tbs, key),
      };
    }
    default:
      throw new Error(`No signer for ${String(key.asymmetricKeyType)}`);
  }
}

/* ------------------------------------------------------- extensions */

export function extension(
  type: string,
  value: Uint8Array,
  critical = false,
): Uint8Array {
  return seq(oid(type), ...(critical ? [bool(true)] : []), octet(value));
}

export const EXT = {
  basicConstraints: (ca: boolean, pathLen?: number) =>
    extension(
      "2.5.29.19",
      seq(
        ...(ca ? [bool(true)] : []),
        ...(pathLen === undefined ? [] : [integer(pathLen)]),
      ),
      true,
    ),
  keyUsage: (usages: readonly number[]) => {
    // Bits numbered as in RFC 5280: 0 digitalSignature … 6 cRLSign.
    let value = 0;
    for (const bit of usages) {
      value |= 0x80 >> bit;
    }
    let unused = 0;
    while (unused < 7 && ((value >> unused) & 1) === 0) {
      unused += 1;
    }
    return extension("2.5.29.15", bits(Uint8Array.of(value), unused), true);
  },
  serverAuth: () => extension("2.5.29.37", seq(oid("1.3.6.1.5.5.7.3.1"))),
  ski: (spki: Uint8Array) => extension("2.5.29.14", octet(keyIdOf(spki))),
  aki: (issuerSpki: Uint8Array) =>
    extension("2.5.29.35", seq(prim(0, keyIdOf(issuerSpki)))),
  sanDns: (...names: readonly string[]) =>
    extension(
      "2.5.29.17",
      seq(
        ...names.map((value) =>
          prim(2, Uint8Array.from(Buffer.from(value, "latin1"))),
        ),
      ),
    ),
} as const;

export const KU = {
  digitalSignature: 0,
  keyEncipherment: 2,
  keyCertSign: 5,
  cRLSign: 6,
} as const;

/* ------------------------------------------------------ certificates */

export interface CertificateSpec {
  readonly serial: string;
  readonly issuer: Uint8Array;
  readonly subject: Uint8Array;
  readonly notBefore: Uint8Array;
  readonly notAfter: Uint8Array;
  readonly spki: Uint8Array;
  readonly extensions?: readonly Uint8Array[];
  readonly signer: Signer;
}

export function certificate(spec: CertificateSpec): Uint8Array {
  const tbs = seq(
    ctx(0, integer(2)),
    integerHex(spec.serial),
    spec.signer.algorithm,
    spec.issuer,
    seq(spec.notBefore, spec.notAfter),
    spec.subject,
    spec.spki,
    ...(spec.extensions === undefined || spec.extensions.length === 0
      ? []
      : [ctx(3, seq(...spec.extensions))]),
  );
  return seq(tbs, spec.signer.algorithm, bits(spec.signer.sign(tbs)));
}

export interface CsrSpec {
  readonly subject: Uint8Array;
  readonly spki: Uint8Array;
  readonly extensions?: readonly Uint8Array[];
  readonly attributes?: readonly Uint8Array[];
  readonly signer: Signer;
}

export function csr(spec: CsrSpec): Uint8Array {
  const attributes = [
    ...(spec.attributes ?? []),
    ...(spec.extensions === undefined || spec.extensions.length === 0
      ? []
      : [seq(oid("1.2.840.113549.1.9.14"), set(seq(...spec.extensions)))]),
  ];
  const info = seq(integer(0), spec.subject, spec.spki, ctx(0, ...attributes));
  return seq(info, spec.signer.algorithm, bits(spec.signer.sign(info)));
}

export function pem(label: string, der: Uint8Array): string {
  const lines =
    Buffer.from(der)
      .toString("base64")
      .match(/.{1,64}/gu) ?? [];
  return [
    `-----BEGIN ${label}-----`,
    ...lines,
    `-----END ${label}-----`,
    "",
  ].join("\n");
}
