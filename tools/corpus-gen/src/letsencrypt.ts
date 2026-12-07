// SPDX-License-Identifier: Apache-2.0
/**
 * Generates corpus/letsencrypt (S-03-21): the certbot layout (cert.pem,
 * chain.pem, fullchain.pem, privkey.pem) for an RSA and an ECDSA
 * certificate, issued by Pebble, the ACME test server of Let's Encrypt.
 * No real Let's Encrypt chains (S-03-1).
 *
 *   pnpm --filter @pki-inspector/corpus-gen letsencrypt
 *
 * Needs Docker. Pebble's CA keys are random per run, so every run changes
 * the bytes; run `crosscheck` afterwards.
 */
import { execFileSync } from "node:child_process";
import { X509Certificate } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type CaseSpec, objectId, pemFragments, writeCase } from "./cases.ts";
import { repositoryRoot } from "./paths.ts";

const generator = "tools/corpus-gen/src/letsencrypt.ts";
const compose = join(
  repositoryRoot,
  "tools/corpus-gen/letsencrypt/compose.yaml",
);
const out = mkdtempSync(join(tmpdir(), "corpus-letsencrypt-"));

function docker(args: readonly string[]): string {
  return execFileSync("docker", ["compose", "-f", compose, ...args], {
    encoding: "utf8",
    env: { ...process.env, CERTBOT_OUT: out },
    stdio: ["ignore", "pipe", "pipe"],
  });
}

const blocks = (text: string): number =>
  text.split("-----BEGIN CERTIFICATE-----").length - 1;

function issue(name: string, keyType: "rsa" | "ecdsa"): CaseSpec {
  const domain = `le-${name}.example.test`;
  docker([
    "run",
    "--rm",
    "certbot",
    "certonly",
    "--standalone",
    "--non-interactive",
    "--agree-tos",
    "--register-unsafely-without-email",
    "--no-verify-ssl",
    "--server",
    "https://pebble:14000/dir",
    "--key-type",
    keyType,
    "--cert-name",
    name,
    "-d",
    domain,
  ]);
  const live = join(out, "live", name);
  const files = Object.fromEntries(
    ["cert.pem", "chain.pem", "fullchain.pem", "privkey.pem"].map((file) => [
      file,
      readFileSync(join(live, file), "utf8"),
    ]),
  );
  const chainCount = blocks(files["chain.pem"] ?? "");
  const leaf = new X509Certificate(files["cert.pem"] ?? "");
  // Pebble decides the validity (90 days for RSA, a short-lived profile of
  // days for ECDSA); check a day after issuance.
  const issued = Date.parse(leaf.validFrom);
  const validationTime = new Date(issued + 24 * 3600 * 1000)
    .toISOString()
    .replace(/\.\d+Z$/u, "Z");
  const left = Date.parse(leaf.validTo) - Date.parse(validationTime);
  const leafDer = Buffer.from(
    (files["cert.pem"] ?? "").replace(/-----[^-]+-----|\s/gu, ""),
    "base64",
  );
  const expiresSoon = left < 30 * 24 * 3600 * 1000;
  return {
    path: `letsencrypt/certbot-${name}`,
    description: `certbot layout for an ${keyType.toUpperCase()} certificate issued by Pebble: cert, chain, fullchain, privkey`,
    generator,
    validationTime,
    crossCheck: `certbot 5.10.0 certonly --standalone --key-type ${keyType} against Pebble 2`,
    files,
    containers: ["pem", "pem", "pem", "pem"],
    objects: { certificate: 1 + chainCount, privateKey: 1 },
    fragments: [
      ...pemFragments("cert.pem", "certificate"),
      ...pemFragments(
        "chain.pem",
        ...Array<string>(chainCount).fill("certificate"),
      ),
      ...pemFragments(
        "fullchain.pem",
        ...Array<string>(1 + chainCount).fill("certificate"),
      ),
      ...pemFragments("privkey.pem", "private-key"),
    ],
    findings: [
      { code: "INPUT.PRIVATE_KEY", ref: "privkey.pem" },
      ...(expiresSoon
        ? [{ code: "VALIDITY.EXPIRES_SOON", ref: objectId(leafDer) }]
        : []),
    ],
  };
}

try {
  docker(["down", "--remove-orphans"]);
  docker(["up", "-d", "pebble"]);
  // Pebble needs a moment before its directory answers.
  await new Promise((resolve) => setTimeout(resolve, 2000));
  for (const spec of [issue("rsa", "rsa"), issue("ecdsa", "ecdsa")]) {
    writeCase(spec);
  }
} finally {
  docker(["down", "--remove-orphans"]);
  rmSync(out, { recursive: true, force: true });
}
