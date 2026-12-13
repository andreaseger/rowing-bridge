import "@fontsource/barlow/latin-500.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow/latin-700.css";
import "@fontsource/barlow-semi-condensed/latin-500.css";
import "@fontsource/barlow-semi-condensed/latin-600.css";
import "@fontsource/barlow-semi-condensed/latin-700.css";
import { render } from "preact";

import { WidgetShowcase } from "./App";
import "@/index.css";
import "./showcase.css";

function start() {
  const theme = new URLSearchParams(location.search).get("theme") ?? localStorage.getItem("theme");
  if (theme === "light" || theme === "solarized-light") {
    document.documentElement.setAttribute("data-theme", "solarized-light");
  } else if (theme) {
    document.documentElement.setAttribute("data-theme", "solarized-dark");
  }
  render(<WidgetShowcase />, document.getElementById("root")!);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", start);
} else {
  start();
}
