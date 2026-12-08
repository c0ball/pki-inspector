// SPDX-License-Identifier: Apache-2.0
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App.tsx";
import { FramedPage } from "./features/startup/FramedPage.tsx";
import { InsecureContextPage } from "./features/startup/InsecureContextPage.tsx";
import { applyPreferencesNow } from "./features/preferences/useApplyPreferences.ts";
import { canStart, isFramed } from "./features/startup/startup.ts";
import { loadAllFonts } from "./styles/fonts.ts";
import "./styles/tokens.css";
import "./styles/base.css";

void loadAllFonts();
applyPreferencesNow();

const container = document.getElementById("root");
if (container === null) {
  throw new Error("Missing #root element");
}

function Root() {
  if (isFramed(window)) {
    return <FramedPage href={window.location.href} />;
  }
  return canStart(window) ? <App /> : <InsecureContextPage />;
}

createRoot(container).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
