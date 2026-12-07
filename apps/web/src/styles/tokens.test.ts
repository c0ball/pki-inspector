// SPDX-License-Identifier: Apache-2.0
/**
 * Recomputes the colour guarantees of the design tokens (S-01b-17):
 * - text 4.5:1 and non-text 3:1 (WCAG 1.4.3, 1.4.11) on every surface a
 *   colour is used on, in light and dark,
 * - the status families stay apart under protanopia and deuteranopia.
 */
import { describe, expect, test } from "vitest";
import tokensCss from "./tokens.css?raw";

type Theme = "light" | "dark";
type Rgb = readonly [number, number, number];

function themeBlock(theme: Theme): string {
  const selector =
    theme === "light"
      ? ':root,\n:root[data-theme="light"] {'
      : ':root[data-theme="dark"] {';
  const start = tokensCss.indexOf(selector);
  if (start < 0) {
    throw new Error(`No ${theme} block in tokens.css`);
  }
  const end = tokensCss.indexOf("\n}", start);
  return tokensCss.slice(start, end);
}

function colors(theme: Theme): ReadonlyMap<string, string> {
  const map = new Map<string, string>();
  for (const match of themeBlock(theme).matchAll(
    /--([a-z0-9-]+):\s*(#[0-9a-f]{6});/gu,
  )) {
    const [, name, value] = match;
    if (name !== undefined && value !== undefined) {
      map.set(name, value);
    }
  }
  return map;
}

function hex(theme: Theme, name: string): string {
  const value = colors(theme).get(name);
  if (value === undefined) {
    throw new Error(`Token --${name} missing in ${theme}`);
  }
  return value;
}

function toLinear(hexColor: string): Rgb {
  const channel = (offset: number): number => {
    const c = Number.parseInt(hexColor.slice(offset, offset + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return [channel(1), channel(3), channel(5)];
}

function luminance(hexColor: string): number {
  const [r, g, b] = toLinear(hexColor);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [
    number,
    number,
  ];
  return (hi + 0.05) / (lo + 0.05);
}

/** Colour vision deficiency, severity 1 (Machado, Oliveira, Fernandes 2009). */
const deficiency = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
} as const;

function simulate(rgb: Rgb, matrix: readonly (readonly number[])[]): Rgb {
  const row = (i: number): number => {
    const m = matrix[i] ?? [0, 0, 0];
    const value =
      (m[0] ?? 0) * rgb[0] + (m[1] ?? 0) * rgb[1] + (m[2] ?? 0) * rgb[2];
    return Math.min(1, Math.max(0, value));
  };
  return [row(0), row(1), row(2)];
}

function oklab([r, g, b]: Rgb): Rgb {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function distance(a: Rgb, b: Rgb): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

const surfaces = [
  "color-window",
  "color-surface",
  "color-surface-sunken",
  "color-surface-hover",
  "color-selection",
];
const statusFamilies = ["error", "warning", "ok", "info", "neutral"];

/** [foreground, background, minimum ratio] */
function pairs(): (readonly [string, string, number])[] {
  const list: (readonly [string, string, number])[] = [];
  for (const surface of surfaces) {
    list.push(["color-text", surface, 4.5]);
    list.push(["color-text-secondary", surface, 4.5]);
  }
  list.push(["color-on-accent", "color-accent", 4.5]);
  list.push(["color-on-accent", "color-accent-hover", 4.5]);
  list.push(["color-accent", "color-surface", 4.5]);
  list.push(["color-accent", "color-window", 4.5]);
  for (const surface of ["color-window", "color-surface", "color-selection"]) {
    list.push(["color-focus", surface, 3]);
  }
  for (const surface of ["color-window", "color-surface"]) {
    list.push(["color-border-control", surface, 3]);
  }
  for (const family of statusFamilies) {
    for (const surface of [
      "color-window",
      "color-surface",
      "color-surface-sunken",
      `status-${family}-bg`,
    ]) {
      list.push([`status-${family}`, surface, 4.5]);
    }
    list.push(["color-text", `status-${family}-bg`, 4.5]);
  }
  return list;
}

describe.each(["light", "dark"] as const)("design tokens (%s)", (theme) => {
  test.each(pairs())("%s on %s reaches %d:1", (fg, bg, minimum) => {
    expect(contrast(hex(theme, fg), hex(theme, bg))).toBeGreaterThanOrEqual(
      minimum,
    );
  });

  test.each(["normal", "protanopia", "deuteranopia"] as const)(
    "status families stay apart with %s vision",
    (vision) => {
      const points = statusFamilies.map((family) => {
        const rgb = toLinear(hex(theme, `status-${family}`));
        return oklab(
          vision === "normal" ? rgb : simulate(rgb, deficiency[vision]),
        );
      });
      let smallest = Number.POSITIVE_INFINITY;
      for (let i = 0; i < points.length; i += 1) {
        for (let j = i + 1; j < points.length; j += 1) {
          const a = points[i];
          const b = points[j];
          if (a !== undefined && b !== undefined) {
            smallest = Math.min(smallest, distance(a, b));
          }
        }
      }
      // 0.05 in OKLab is clearly visible on small marks; symbols and text add
      // a second and third signal in every component.
      expect(smallest).toBeGreaterThanOrEqual(0.05);
    },
  );
});
