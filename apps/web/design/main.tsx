// SPDX-License-Identifier: Apache-2.0
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { applyPreferencesNow } from "../src/features/preferences/useApplyPreferences.ts";
import { isLocale } from "../src/i18n/i18n.ts";
import { usePreferences } from "../src/state/preferences.ts";
import { loadAllFonts } from "../src/styles/fonts.ts";
import "../src/styles/tokens.css";
import "../src/styles/base.css";
import { Gallery } from "./Gallery.tsx";

// ?theme=light|dark and ?lang=de|en pin the look, so screenshot tests can
// open every combination directly.
const params = new URLSearchParams(window.location.search);
const theme = params.get("theme");
if (theme === "light" || theme === "dark") {
  usePreferences.setState({ theme });
}
const lang = params.get("lang");
if (isLocale(lang)) {
  usePreferences.setState({ locale: lang });
}

void loadAllFonts();
applyPreferencesNow();

const container = document.getElementById("root");
if (container === null) {
  throw new Error("Missing #root element");
}

createRoot(container).render(
  <StrictMode>
    <Gallery />
  </StrictMode>,
);
