// SPDX-License-Identifier: Apache-2.0
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App.tsx";
import { InsecureContextPage } from "./features/secure-context/InsecureContextPage.tsx";
import { applyPreferencesNow } from "./features/preferences/useApplyPreferences.ts";
import { canStart } from "./features/secure-context/secureContext.ts";
import { loadAllFonts } from "./styles/fonts.ts";
import "./styles/tokens.css";
import "./styles/base.css";

void loadAllFonts();
applyPreferencesNow();

const container = document.getElementById("root");
if (container === null) {
  throw new Error("Missing #root element");
}

createRoot(container).render(
  <StrictMode>
    {canStart(window) ? <App /> : <InsecureContextPage />}
  </StrictMode>,
);
