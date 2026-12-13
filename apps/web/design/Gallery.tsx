// SPDX-License-Identifier: Apache-2.0
import { useApplyPreferences } from "../src/features/preferences/useApplyPreferences.ts";
import {
  LanguageSwitch,
  ThemeSwitch,
} from "../src/features/preferences/PreferenceSwitches.tsx";
import { pages, type GalleryPage } from "./pages/registry.ts";
import { useRoute } from "./useRoute.ts";
import styles from "./Gallery.module.css";

const groups: readonly GalleryPage["group"][] = [
  "Foundations",
  "Components",
  "Screens",
  "Live screens",
];

export function Gallery() {
  useApplyPreferences();
  const route = useRoute();
  const page = pages.find((entry) => entry.id === route);

  if (page?.screen === true) {
    const Screen = page.component;
    // A new key per page, so every live screen starts afresh.
    return <Screen key={page.id} />;
  }

  const Current = page?.component;
  return (
    <div className={styles.gallery}>
      <nav className={styles.nav} aria-label="Gallery pages">
        <p className={styles.brand}>Design gallery</p>
        {groups.map((group) => {
          const entries = pages.filter((entry) => entry.group === group);
          if (entries.length === 0) {
            return null;
          }
          return (
            <section key={group} className={styles.group}>
              <h2 className={styles.groupTitle}>{group}</h2>
              <ul className={styles.list}>
                {entries.map((entry) => (
                  <li key={entry.id}>
                    <a
                      className={styles.link}
                      href={`#/${entry.id}`}
                      aria-current={entry.id === route ? "page" : undefined}
                    >
                      {entry.title}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </nav>
      <main className={styles.content}>
        <header className={styles.toolbar}>
          <h1 className={styles.title}>{page?.title ?? "Overview"}</h1>
          <div className={styles.switches}>
            <LanguageSwitch />
            <ThemeSwitch />
          </div>
        </header>
        <div className={styles.page}>
          {Current === undefined ? (
            <p className={styles.intro}>
              Building blocks and screens of PKI Inspector, built from the real
              tokens and components. Screens 01–11 are the mockups the views
              were built after; live screens show the real app with the real
              engine and test files from the corpus. See docs/design/README.md
              for the principles. Screens open at full size; use the browser’s
              back button to return.
            </p>
          ) : (
            <Current />
          )}
        </div>
      </main>
    </div>
  );
}
