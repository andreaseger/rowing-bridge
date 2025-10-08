/**
 * This file is the entry point for the React app, it sets up the root
 * element and renders the appropriate component based on the current route.
 *
 * It is included in `src/index.html` and `src/full.html`.
 */

import { createRoot } from "react-dom/client";

import { App } from "./App";

function start() {
  const root = createRoot(document.getElementById("root")!);
  root.render(<App />);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", start);
} else {
  start();
}
