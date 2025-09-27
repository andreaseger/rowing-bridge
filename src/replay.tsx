import React from "react";
import { createRoot } from "react-dom/client";

import { ReplayPage } from "./frontend/replay/ui";
import "./index.css";

function start() {
  const root = createRoot(document.getElementById("root")!);
  root.render(<ReplayPage />);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", start);
} else {
  start();
}
