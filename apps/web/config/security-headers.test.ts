// SPDX-License-Identifier: Apache-2.0
import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";
import {
  allowedInlineStyles,
  cspDirectives,
  nginxSecurityHeaders,
  securityHeaders,
  serializeCsp,
} from "./security-headers.ts";

describe("security headers", () => {
  test("blocks all network access for scripts", () => {
    expect(serializeCsp({ forMeta: false })).toContain("connect-src 'none'");
    expect(serializeCsp({ forMeta: false })).toContain("default-src 'none'");
  });

  test("workers start from blob: modules, which inherit the policy", () => {
    expect(cspDirectives["worker-src"]).toEqual(["'self'", "blob:"]);
  });

  test("the meta CSP equals the header CSP without meta-incompatible directives", () => {
    const header = serializeCsp({ forMeta: false });
    const meta = serializeCsp({ forMeta: true });
    expect(meta).not.toContain("frame-ancestors");
    expect(header.replace("; frame-ancestors 'none'", "")).toBe(meta);
  });

  test("the nginx snippet sets every header with always", () => {
    const snippet = nginxSecurityHeaders();
    for (const [name, value] of Object.entries(securityHeaders())) {
      expect(snippet).toContain(`add_header ${name} "${value}" always;`);
    }
  });

  test("style-src allows exactly the documented React Aria inline styles", () => {
    const hashes = Object.values(allowedInlineStyles).map(
      (text) =>
        `'sha256-${createHash("sha256").update(text, "utf8").digest("base64")}'`,
    );
    expect(cspDirectives["style-src"]).toEqual(["'self'", ...hashes]);
    expect(serializeCsp({ forMeta: false })).not.toContain("unsafe-inline");
  });

  test("no header value contains a double quote that would break nginx", () => {
    for (const value of Object.values(securityHeaders())) {
      expect(value).not.toContain('"');
    }
  });
});
