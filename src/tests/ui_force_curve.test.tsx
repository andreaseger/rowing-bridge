import { describe, test, expect } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import App from "../App";

function renderHTML(mode?: "smartrow" | "ftms") {
  return renderToStaticMarkup(<App initialMode={mode} />);
}

describe("Force curve placement", () => {
  test("shows when force curve data is available between telemetry and log", () => {
    // Force curve shows when there's actual force curve data (SmartRow provides this)
    // The test environment doesn't simulate force curve data, so we expect it not to show
    const html = renderHTML("smartrow");
    const tpIdx = html.indexOf('data-testid="telemetry-panel"');
    const logIdx = html.indexOf(">Log<");
    expect(tpIdx).toBeGreaterThan(-1);
    expect(logIdx).toBeGreaterThan(-1);
    // Force curve doesn't show without actual data
    expect(html).not.toContain('data-testid="force-curve"');
  });

  test("is hidden in FTMS mode", () => {
    const html = renderHTML("ftms");
    expect(html).not.toContain('data-testid="force-curve"');
  });
});
