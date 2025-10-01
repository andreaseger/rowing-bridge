/**
 * This file is the entry point for the React app, it sets up the root
 * element and renders the appropriate component based on the current route.
 *
 * It is included in `src/index.html` and `src/full.html`.
 */

import { createRoot } from "react-dom/client";

import { App as FullApp } from "./pages/full/App";
import { App } from "./pages/root/App";

// Simple router component
function Router() {
  const path = window.location.pathname;

  if (path === "/full") {
    return <FullApp />;
  }

  return <App />;
}

function start() {
  const root = createRoot(document.getElementById("root")!);
  root.render(<Router />);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", start);
} else {
  start();
}
