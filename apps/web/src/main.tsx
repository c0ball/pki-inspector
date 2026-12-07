// SPDX-License-Identifier: Apache-2.0
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App.tsx";
import { InsecureContextPage } from "./features/secure-context/InsecureContextPage.tsx";
import { canStart } from "./features/secure-context/secureContext.ts";
import "./styles/fonts.ts";
import "./styles/tokens.css";
import "./styles/base.css";

const container = document.getElementById("root");
if (container === null) {
  throw new Error("Missing #root element");
}

createRoot(container).render(
  <StrictMode>
    {canStart(window) ? <App /> : <InsecureContextPage />}
  </StrictMode>,
);
