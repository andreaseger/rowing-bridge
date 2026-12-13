/**
 * Entry point: applies the saved theme, loads the bundled fonts and renders the app.
 * In dev builds `?sim[=speed]` replays a recording instead of real hardware.
 */
import "@fontsource/barlow/latin-500.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow/latin-700.css";
import "@fontsource/barlow-semi-condensed/latin-500.css";
import "@fontsource/barlow-semi-condensed/latin-600.css";
import "@fontsource/barlow-semi-condensed/latin-700.css";
import { render } from "preact";

import { App } from "./App";

function applySavedTheme() {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem("theme");
  } catch {
    // storage blocked: fall back to the system preference
  }
  if (saved === "solarized-dark" || saved === "solarized-light") {
    document.documentElement.setAttribute("data-theme", saved);
  } else if (window.matchMedia?.("(prefers-color-scheme: light)").matches) {
    document.documentElement.setAttribute("data-theme", "solarized-light");
  }
}

async function start() {
  applySavedTheme();
  let simNote: string | null = null;
  if (import.meta.env.DEV) {
    const params = new URLSearchParams(location.search);
    if (params.has("sim")) {
      const { installSimulation } = await import("./frontend/sim/sim");
      simNote = await installSimulation(params);
    }
  }
  render(<App simNote={simNote} />, document.getElementById("root")!);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => void start());
} else {
  void start();
}
