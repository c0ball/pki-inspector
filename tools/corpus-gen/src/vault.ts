// SPDX-License-Identifier: Apache-2.0
/**
 * Generates corpus/vault: real outputs of Vault 2.2.2 for V1–V8 of the Vault
 * acceptance scope (docs/architektur/testkorpus.md, S-02-11). Starts a fresh
 * dev server with tools/corpus-gen/vault/compose.yaml, sets up a root and an
 * intermediate mount and stores every output unchanged.
 *
 *   pnpm --filter @pki-inspector/corpus-gen vault
 *
 * V9 copies a certificate and the CA chain out of the web UI with Playwright,
 * exactly as a person would with the copy buttons (S-02-12).
 *
 * Needs Docker, OpenSSL 3 and the Playwright Chromium build. The expectations in case.json are derived from
 * Vault's own structure (field = role, PEM label = type), independently of
 * the app's detection code. Keys in the outputs are dev-server test keys.
 */
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { corpusRoot, repositoryRoot } from "./paths.ts";

const vaultRoot = join(corpusRoot, "vault");
const compose = join(repositoryRoot, "tools/corpus-gen/vault/compose.yaml");
const generator = "tools/corpus-gen/src/vault.ts";
const validationTime = "2027-06-01T00:00:00Z";
const ttl = "43800h";

/* ------------------------------------------------------------ the server */

function docker(args: readonly string[], input?: string): string {
  return execFileSync("docker", ["compose", "-f", compose, ...args], {
    input,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
  });
}

/** Runs the Vault CLI inside the container; stdout exactly as Vault prints it. */
function vault(...args: readonly string[]): string {
  return docker(["exec", "-T", "vault", "vault", ...args]);
}

async function api(path: string, body: unknown): Promise<string> {
  const response = await fetch(`http://127.0.0.1:8200/v1/${path}`, {
    method: "POST",
    headers: { "X-Vault-Token": "root", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(
      `Vault API ${path}: ${String(response.status)} ${await response.text()}`,
    );
  }
  return response.text();
}

async function startFresh(): Promise<void> {
  docker(["down", "--remove-orphans"]);
  docker(["up", "-d"]);
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      vault("status");
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  throw new Error("Vault did not start");
}

/* --------------------------------------------- independent expectations */

interface ExpectedFragment {
  readonly ref: string;
  readonly type: string;
  readonly role?: string;
}

interface Expectation {
  readonly container: string;
  readonly fragments: ExpectedFragment[];
  /** DER (hex) per object kind, to count distinct objects. */
  readonly objects: Map<string, Set<string>>;
  readonly duplicates: string[];
}

const roles = ["certificate", "issuing_ca", "ca_chain", "private_key", "csr"];
const blockPattern = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/gu;

function typeOfLabel(label: string): string {
  if (label.endsWith("PRIVATE KEY")) {
    return "private-key";
  }
  if (label.includes("REQUEST")) {
    return "csr";
  }
  return "certificate";
}

function typeOfRole(role: string): string {
  return role === "private_key"
    ? "private-key"
    : role === "csr"
      ? "csr"
      : "certificate";
}

function blocksOf(
  text: string,
): { label: string; der: string; offset: number }[] {
  return [...text.matchAll(blockPattern)].map((match) => ({
    label: match[1] ?? "",
    der: Buffer.from((match[2] ?? "").replace(/\s+/gu, ""), "base64").toString(
      "hex",
    ),
    offset: match.index,
  }));
}

function remember(expectation: Expectation, type: string, der: string): void {
  const set = expectation.objects.get(type) ?? new Set<string>();
  set.add(der);
  expectation.objects.set(type, set);
}

function emptyExpectation(container: string): Expectation {
  return { container, fragments: [], objects: new Map(), duplicates: [] };
}

function expectJson(file: string, text: string): Expectation {
  const json = JSON.parse(text) as Record<string, unknown>;
  const wrapped = typeof json.data === "object" && json.data !== null;
  const data = (wrapped ? json.data : json) as Record<string, unknown>;
  const prefix = wrapped ? "data." : "";
  const expectation = emptyExpectation("vault-json");
  for (const [field, value] of Object.entries(data)) {
    if (!roles.includes(field)) {
      continue;
    }
    const strings: [string, string, string | null][] = Array.isArray(value)
      ? (value as string[]).map((entry, index) => [
          `${prefix}${field}[${String(index)}]`,
          entry,
          `${prefix}${field}`,
        ])
      : typeof value === "string"
        ? [[`${prefix}${field}`, value, null]]
        : [];
    const sequences = new Map<string, Set<string>>();
    for (const [path, entry, arrayPath] of strings) {
      if (entry === "") {
        continue;
      }
      const blocks = blocksOf(entry);
      if (blocks.length === 0) {
        const type = typeOfRole(field);
        expectation.fragments.push({
          ref: `${file}:${path}`,
          type,
          role: field,
        });
        remember(
          expectation,
          type,
          Buffer.from(entry, "base64").toString("hex"),
        );
        continue;
      }
      blocks.forEach((block, index) => {
        const type = typeOfLabel(block.label);
        const ref =
          blocks.length === 1
            ? `${file}:${path}`
            : `${file}:${path}#${String(index)}`;
        expectation.fragments.push({ ref, type, role: field });
        remember(expectation, type, block.der);
        const sequenceKey = blocks.length === 1 ? (arrayPath ?? path) : path;
        const seen = sequences.get(sequenceKey) ?? new Set<string>();
        if (type === "certificate" && seen.has(block.der)) {
          expectation.duplicates.push(ref);
        }
        seen.add(block.der);
        sequences.set(sequenceKey, seen);
      });
    }
  }
  return expectation;
}

function expectText(file: string, text: string): Expectation {
  const table = /^Key[ \t]+Value[ \t]*\r?\n-{3}[ \t]+-{5}/mu.test(text);
  const expectation = emptyExpectation(table ? "vault-table" : "pem");
  const rows = table
    ? [...text.matchAll(/^([a-z][a-z0-9_]*)[ \t]{2,}\S/gmu)].map((match) => ({
        field: match[1] ?? "",
        start: match.index,
      }))
    : [];
  const seen = new Map<string, Set<string>>();
  blocksOf(text).forEach((block, index) => {
    const row = rows.filter((entry) => entry.start <= block.offset).at(-1);
    const type = typeOfLabel(block.label);
    const ref = `${file}:pem[${String(index)}]`;
    const role =
      row !== undefined && roles.includes(row.field) ? row.field : undefined;
    expectation.fragments.push({
      ref,
      type,
      ...(role === undefined ? {} : { role }),
    });
    remember(expectation, type, block.der);
    const key = row?.field ?? "pem";
    const set = seen.get(key) ?? new Set<string>();
    if (type === "certificate" && set.has(block.der)) {
      expectation.duplicates.push(ref);
    }
    set.add(block.der);
    seen.set(key, set);
  });
  return expectation;
}

/* ---------------------------------------------------------- case writing */

function writeCase(
  name: string,
  description: string,
  files: Readonly<Record<string, string>>,
  command: string,
): void {
  const directory = join(vaultRoot, name);
  rmSync(directory, { recursive: true, force: true });
  mkdirSync(directory, { recursive: true });
  const expectations: Expectation[] = [];
  for (const [file, content] of Object.entries(files)) {
    writeFileSync(join(directory, file), content);
    expectations.push(
      file.endsWith(".json")
        ? expectJson(file, content)
        : expectText(file, content),
    );
  }
  const count = (type: string): number =>
    new Set(
      expectations.flatMap((entry) => [...(entry.objects.get(type) ?? [])]),
    ).size;
  const findings = [
    ...Object.keys(files)
      .filter(
        (_, index) =>
          (expectations[index]?.objects.get("private-key")?.size ?? 0) > 0,
      )
      .map((file) => ({ code: "INPUT.PRIVATE_KEY", ref: file })),
    ...expectations.flatMap((entry) =>
      entry.duplicates.map((ref) => ({ code: "CHAIN.DUPLICATE", ref })),
    ),
  ];
  const definition = {
    $schema: "../../case.schema.json",
    description,
    inputs: Object.keys(files),
    validationTime,
    generator,
    crossCheck: `Vault 2.2.2: ${command}`,
    expect: {
      containers: expectations.map((entry) => entry.container).sort(),
      objects: {
        certificate: count("certificate"),
        csr: count("csr"),
        privateKey: count("private-key"),
      },
      fragments: expectations.flatMap((entry) => entry.fragments),
      findings,
    },
  };
  writeFileSync(
    join(directory, "case.json"),
    `${JSON.stringify(definition, null, 2)}\n`,
  );
  console.log(`wrote ${relative(repositoryRoot, directory)}`);
}

function serialOf(json: string): string {
  const data = (JSON.parse(json) as { data: { serial_number: string } }).data;
  return data.serial_number;
}

/* ------------------------------------------------------------------ main */

const work = mkdtempSync(join(tmpdir(), "corpus-vault-"));
try {
  await startFresh();

  // Root and intermediate mount; V8 comes out of this setup.
  vault("secrets", "enable", "-max-lease-ttl=175200h", "pki");
  const root = vault(
    "write",
    "-field=certificate",
    "pki/root/generate/internal",
    "common_name=Corpus Vault Root",
    "key_type=ec",
    "key_bits=384",
    "ttl=175200h",
  );
  vault("secrets", "enable", "-path=pki_int", "-max-lease-ttl=131400h", "pki");
  const v8Csr = vault(
    "write",
    "-format=json",
    "pki_int/intermediate/generate/internal",
    "common_name=Corpus Vault Intermediate",
    "key_type=rsa",
    "key_bits=2048",
  );
  const intermediateCsr = (JSON.parse(v8Csr) as { data: { csr: string } }).data
    .csr;
  const v8Signed = vault(
    "write",
    "-format=json",
    "pki/root/sign-intermediate",
    `csr=${intermediateCsr}`,
    "ttl=131400h",
  );
  const intermediate = (
    JSON.parse(v8Signed) as { data: { certificate: string } }
  ).data.certificate;
  // Imported with the root, as HashiCorp's tutorial does (format=pem_bundle),
  // so ca_chain on the intermediate mount reaches the root.
  vault(
    "write",
    "pki_int/intermediate/set-signed",
    `certificate=${intermediate.trimEnd()}\n${root.trimEnd()}`,
  );
  for (const [role, type, bits] of [
    ["rsa", "rsa", "2048"],
    ["ec", "ec", "256"],
    ["ed25519", "ed25519", "0"],
  ]) {
    vault(
      "write",
      `pki_int/roles/${role ?? ""}`,
      `key_type=${type ?? ""}`,
      `key_bits=${bits ?? ""}`,
      "allowed_domains=example.test",
      "allow_subdomains=true",
      "max_ttl=87600h",
    );
  }
  vault(
    "write",
    "pki/roles/root-leaf",
    "key_type=ec",
    "key_bits=256",
    "allowed_domains=example.test",
    "allow_subdomains=true",
    "max_ttl=87600h",
  );

  // V1: issue with -format=json
  for (const role of ["rsa", "ec", "ed25519"]) {
    const command = `vault write -format=json pki_int/issue/${role} common_name=v1-${role}.example.test ttl=${ttl}`;
    writeCase(
      `v1-issue-json-${role}`,
      `V1: issue from the intermediate mount, ${role} key, -format=json`,
      {
        "response.json": vault(
          "write",
          "-format=json",
          `pki_int/issue/${role}`,
          `common_name=v1-${role}.example.test`,
          `ttl=${ttl}`,
        ),
      },
      command,
    );
  }
  writeCase(
    "v1-issue-json-root-mount",
    "V1: leaf issued directly from the root mount, -format=json",
    {
      "response.json": vault(
        "write",
        "-format=json",
        "pki/issue/root-leaf",
        "common_name=v1-root.example.test",
        `ttl=${ttl}`,
      ),
    },
    `vault write -format=json pki/issue/root-leaf common_name=v1-root.example.test ttl=${ttl}`,
  );

  // V2: the same in the default table output
  for (const role of ["rsa", "ec"]) {
    writeCase(
      `v2-issue-table-${role}`,
      `V2: issue in the default table output, ${role} key`,
      {
        "response.txt": vault(
          "write",
          `pki_int/issue/${role}`,
          `common_name=v2-${role}.example.test`,
          `ttl=${ttl}`,
        ),
      },
      `vault write pki_int/issue/${role} common_name=v2-${role}.example.test ttl=${ttl}`,
    );
  }

  // V3: single fields; every call issues a new certificate
  const fields: Record<string, string> = {};
  for (const field of [
    "certificate",
    "issuing_ca",
    "ca_chain",
    "private_key",
  ]) {
    fields[`${field}.pem`] = vault(
      "write",
      `-field=${field}`,
      "pki_int/issue/rsa",
      `common_name=v3-${field.replace("_", "-")}.example.test`,
      `ttl=${ttl}`,
    );
  }
  writeCase(
    "v3-fields-rsa",
    "V3: -field=certificate, issuing_ca, ca_chain and private_key (four issuances); ca_chain in the Go list format",
    fields,
    "vault write -field=<field> pki_int/issue/rsa …",
  );

  // V4: format=der and format=pem_bundle
  writeCase(
    "v4-der-json",
    "V4: format=der as JSON; every field is Base64 DER without header",
    {
      "response.json": vault(
        "write",
        "-format=json",
        "pki_int/issue/ec",
        "common_name=v4-der.example.test",
        "format=der",
        `ttl=${ttl}`,
      ),
    },
    `vault write -format=json pki_int/issue/ec common_name=v4-der.example.test format=der ttl=${ttl}`,
  );
  writeCase(
    "v4-pem-bundle-json",
    "V4: format=pem_bundle as JSON; certificate holds key, leaf, intermediate and root",
    {
      "response.json": vault(
        "write",
        "-format=json",
        "pki_int/issue/rsa",
        "common_name=v4-bundle.example.test",
        "format=pem_bundle",
        `ttl=${ttl}`,
      ),
    },
    `vault write -format=json pki_int/issue/rsa common_name=v4-bundle.example.test format=pem_bundle ttl=${ttl}`,
  );
  writeCase(
    "v4-pem-bundle-table",
    "V4: format=pem_bundle in the table output",
    {
      "response.txt": vault(
        "write",
        "pki_int/issue/ec",
        "common_name=v4-bundle-table.example.test",
        "format=pem_bundle",
        `ttl=${ttl}`,
      ),
    },
    `vault write pki_int/issue/ec common_name=v4-bundle-table.example.test format=pem_bundle ttl=${ttl}`,
  );

  // V5: sign a CSR; the submitted CSR and its key belong to the case
  const opensslKey: Record<string, readonly string[]> = {
    rsa: ["genpkey", "-algorithm", "RSA", "-pkeyopt", "rsa_keygen_bits:2048"],
    ec: ["genpkey", "-algorithm", "EC", "-pkeyopt", "ec_paramgen_curve:P-256"],
    ed25519: ["genpkey", "-algorithm", "ED25519"],
  };
  for (const role of ["rsa", "ec", "ed25519"]) {
    const keyFile = join(work, `${role}.key`);
    const key = execFileSync("openssl", opensslKey[role] ?? [], {
      encoding: "utf8",
    });
    writeFileSync(keyFile, key);
    const csr = execFileSync(
      "openssl",
      ["req", "-new", "-key", keyFile, "-subj", `/CN=v5-${role}.example.test`],
      { encoding: "utf8" },
    );
    writeCase(
      `v5-sign-${role}`,
      `V5: sign a CSR with the ${role} role; response, submitted CSR and key`,
      {
        "response.json": vault(
          "write",
          "-format=json",
          `pki_int/sign/${role}`,
          `csr=${csr}`,
          `common_name=v5-${role}.example.test`,
          `ttl=${ttl}`,
        ),
        "request.csr": csr,
        "request.key": key,
      },
      `vault write -format=json pki_int/sign/${role} csr=@request.csr`,
    );
  }

  // V6: API responses with data wrapper
  writeCase(
    "v6-api-issue",
    "V6: issue via the HTTP API (curl), with data, auth and wrap_info",
    {
      "response.json": await api("pki_int/issue/ec", {
        common_name: "v6-issue.example.test",
        ttl,
      }),
    },
    "curl -X POST $VAULT_ADDR/v1/pki_int/issue/ec",
  );
  const apiKeyFile = join(work, "api.key");
  writeFileSync(
    apiKeyFile,
    execFileSync("openssl", opensslKey.ec ?? [], { encoding: "utf8" }),
  );
  const apiCsr = execFileSync(
    "openssl",
    ["req", "-new", "-key", apiKeyFile, "-subj", "/CN=v6-sign.example.test"],
    { encoding: "utf8" },
  );
  writeCase(
    "v6-api-sign",
    "V6: sign via the HTTP API (curl)",
    {
      "response.json": await api("pki_int/sign/ec", {
        csr: apiCsr,
        common_name: "v6-sign.example.test",
        ttl,
      }),
    },
    "curl -X POST $VAULT_ADDR/v1/pki_int/sign/ec",
  );

  // V7: read a certificate and the CA chain
  const issued = vault(
    "write",
    "-format=json",
    "pki_int/issue/ec",
    "common_name=v7.example.test",
    `ttl=${ttl}`,
  );
  const serial = serialOf(issued);
  writeCase(
    "v7-read-cert-json",
    "V7: vault read pki_int/cert/<serial> as JSON",
    {
      "response.json": vault("read", "-format=json", `pki_int/cert/${serial}`),
    },
    "vault read -format=json pki_int/cert/<serial>",
  );
  writeCase(
    "v7-read-cert-table",
    "V7: vault read pki_int/cert/<serial> as table",
    {
      "response.txt": vault("read", `pki_int/cert/${serial}`),
    },
    "vault read pki_int/cert/<serial>",
  );
  writeCase(
    "v7-read-ca-chain-json",
    "V7: vault read pki_int/cert/ca_chain as JSON; ca_chain is one string with several blocks",
    {
      "response.json": vault("read", "-format=json", "pki_int/cert/ca_chain"),
    },
    "vault read -format=json pki_int/cert/ca_chain",
  );
  writeCase(
    "v7-read-ca-chain-table",
    "V7: vault read pki_int/cert/ca_chain as table",
    {
      "response.txt": vault("read", "pki_int/cert/ca_chain"),
    },
    "vault read pki_int/cert/ca_chain",
  );

  // V8: intermediate CSR and the signed intermediate
  writeCase(
    "v8-intermediate-csr",
    "V8: CSR from pki_int/intermediate/generate/internal",
    {
      "response.json": v8Csr,
    },
    "vault write -format=json pki_int/intermediate/generate/internal",
  );
  writeCase(
    "v8-sign-intermediate",
    "V8: pki/root/sign-intermediate; ca_chain contains the issued certificate itself",
    {
      "response.json": v8Signed,
    },
    "vault write -format=json pki/root/sign-intermediate csr=…",
  );

  // V9: copy out of the web UI. A root token is not kept across reloads, so
  // the whole walk happens in one page without navigating by URL.
  const v9Serial = serialOf(
    vault(
      "write",
      "-format=json",
      "pki_int/issue/ec",
      "common_name=v9.example.test",
      `ttl=${ttl}`,
    ),
  );
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext();
    await context.grantPermissions(["clipboard-read", "clipboard-write"], {
      origin: "http://127.0.0.1:8200",
    });
    const page = await context.newPage();
    // The generator compiles without DOM types; the page has the clipboard.
    const clipboard = async (): Promise<string> =>
      String(await page.evaluate("navigator.clipboard.readText()"));
    await page.goto("http://127.0.0.1:8200/ui/vault/auth?with=token");
    await page.getByLabel("Token", { exact: true }).fill("root");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(/dashboard/u);
    await page
      .getByRole("link", { name: /pki_int/u })
      .first()
      .click();
    await page.getByRole("link", { name: "Certificates", exact: true }).click();
    await page
      .locator('[aria-label="certificate serial number"]', {
        hasText: v9Serial,
      })
      .click();
    await page.getByRole("button", { name: "Copy" }).first().click();
    const certificate = await clipboard();
    await page.getByRole("link", { name: "pki_int" }).first().click();
    await page.getByRole("link", { name: "Issuers", exact: true }).click();
    await page
      .locator('[role="link"]')
      .filter({ hasText: /[0-9a-f-]{36}/u })
      .first()
      .click();
    // Copy buttons on the issuer page: certificate, CA chain, issuer id.
    await page.getByRole("button", { name: "Copy" }).nth(1).click();
    const caChain = await clipboard();
    writeCase(
      "v9-web-ui",
      "V9: certificate and CA chain copied out of the Vault web UI with its copy buttons",
      {
        "certificate.pem": certificate,
        "ca_chain.pem": caChain,
      },
      "Vault UI: pki_int, Certificates, copy; Issuers, CA Chain, copy",
    );
  } finally {
    await browser.close();
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
