// SPDX-License-Identifier: Apache-2.0
import { useEffect, useState } from "react";
import { usePreferences } from "../../src/state/preferences.ts";
import styles from "./pages.module.css";

const groups: readonly { title: string; tokens: readonly string[] }[] = [
  {
    title: "Surfaces",
    tokens: [
      "color-window",
      "color-surface",
      "color-surface-sunken",
      "color-surface-hover",
      "color-surface-pressed",
      "color-selection",
    ],
  },
  {
    title: "Lines",
    tokens: [
      "color-separator",
      "color-separator-strong",
      "color-border-control",
    ],
  },
  {
    title: "Text and accent",
    tokens: [
      "color-text",
      "color-text-secondary",
      "color-accent",
      "color-accent-hover",
      "color-on-accent",
      "color-focus",
    ],
  },
  {
    title: "Status",
    tokens: [
      "status-error",
      "status-error-bg",
      "status-warning",
      "status-warning-bg",
      "status-ok",
      "status-ok-bg",
      "status-info",
      "status-info-bg",
      "status-neutral",
      "status-neutral-bg",
    ],
  },
];

function useComputedTokens(): ReadonlyMap<string, string> {
  const theme = usePreferences((state) => state.theme);
  const [values, setValues] = useState<ReadonlyMap<string, string>>(new Map());
  useEffect(() => {
    // Wait a frame so the theme attribute is applied first.
    const frame = requestAnimationFrame(() => {
      const style = getComputedStyle(document.documentElement);
      const map = new Map<string, string>();
      for (const group of groups) {
        for (const token of group.tokens) {
          map.set(token, style.getPropertyValue(`--${token}`).trim());
        }
      }
      setValues(map);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [theme]);
  return values;
}

export function ColorsPage() {
  const values = useComputedTokens();
  return (
    <div className={styles.stack}>
      {groups.map((group) => (
        <section key={group.title} className={styles.section}>
          <h2 className={styles.sectionTitle}>{group.title}</h2>
          <ul className={styles.swatches}>
            {group.tokens.map((token) => (
              <li key={token} className={styles.swatch}>
                <span
                  className={styles.chip}
                  // Gallery only: swatches show the token itself.
                  data-token={token}
                />
                <code className={styles.tokenName}>--{token}</code>
                <span className={styles.tokenValue}>
                  {values.get(token) ?? ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
