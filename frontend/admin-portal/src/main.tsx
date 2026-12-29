import React from "react";
import { createRoot } from "react-dom/client";
import { portalBaseStyles } from "@sms/ui";
import App from "./App";

const styleEl = document.createElement("style");
styleEl.textContent = portalBaseStyles;
document.head.appendChild(styleEl);

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
