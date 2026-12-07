// SPDX-License-Identifier: Apache-2.0
/**
 * Generic JSON walker (architecture 2.1, step 2; E5): visits every string and
 * remembers its path, e.g. `data.ca_chain[1]`. Which strings carry PKI
 * content is decided by the detection layer, not here.
 */

export type PathSegment = string | number;

export interface JsonString {
  readonly path: string;
  readonly segments: readonly PathSegment[];
  readonly value: string;
}

export type JsonWalk =
  | {
      readonly ok: true;
      readonly root: unknown;
      readonly strings: readonly JsonString[];
      /** Parts deeper than the limit were not visited (S-02-7). */
      readonly tooDeep: boolean;
    }
  | { readonly ok: false };

export function formatPath(segments: readonly PathSegment[]): string {
  let path = "";
  for (const segment of segments) {
    if (typeof segment === "number") {
      path += `[${String(segment)}]`;
    } else if (/^[A-Za-z_$][\w$]*$/u.test(segment)) {
      path += path === "" ? segment : `.${segment}`;
    } else {
      path += `[${JSON.stringify(segment)}]`;
    }
  }
  return path === "" ? "$" : path;
}

/** Parses JSON text; null when it is not JSON or nests beyond the engine's stack. */
export function parseJson(text: string): { readonly value: unknown } | null {
  const trimmed = text.trim();
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) {
    return null;
  }
  try {
    return { value: JSON.parse(trimmed) as unknown };
  } catch {
    return null;
  }
}

export function walkJson(text: string, maxDepth = 64): JsonWalk {
  const parsed = parseJson(text);
  if (parsed === null) {
    return { ok: false };
  }
  const strings: JsonString[] = [];
  let tooDeep = false;

  // Iterative, so hostile nesting cannot exhaust the call stack.
  const stack: { value: unknown; segments: PathSegment[] }[] = [
    { value: parsed.value, segments: [] },
  ];
  const pending: { value: unknown; segments: PathSegment[] }[] = [];
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) {
      break;
    }
    const { value, segments } = item;
    if (typeof value === "string") {
      strings.push({ path: formatPath(segments), segments, value });
      continue;
    }
    if (value === null || typeof value !== "object") {
      continue;
    }
    if (segments.length >= maxDepth) {
      tooDeep = true;
      continue;
    }
    pending.length = 0;
    if (Array.isArray(value)) {
      value.forEach((entry: unknown, index) => {
        pending.push({ value: entry, segments: [...segments, index] });
      });
    } else {
      for (const [key, entry] of Object.entries(value)) {
        pending.push({ value: entry as unknown, segments: [...segments, key] });
      }
    }
    // Push in reverse so strings come out in document order.
    for (let index = pending.length - 1; index >= 0; index -= 1) {
      const next = pending[index];
      if (next !== undefined) {
        stack.push(next);
      }
    }
  }
  return { ok: true, root: parsed.value, strings, tooDeep };
}
