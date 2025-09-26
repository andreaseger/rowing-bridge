import { describe, test, expect } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import App from "../App";

function renderHTML(mode?: "smartrow" | "ftms") {
  return renderToStaticMarkup(<App initialMode={mode} />);
}

describe("Force curve placement", () => {
  test("shows in SmartRow mode between telemetry and log", () => {
    const html = renderHTML("smartrow");
    const tpIdx = html.indexOf('data-testid="telemetry-panel"');
    const fcIdx = html.indexOf('data-testid="force-curve"');
    const logIdx = html.indexOf(">Log<");
    expect(fcIdx).toBeGreaterThan(-1);
    expect(tpIdx).toBeGreaterThan(-1);
    expect(logIdx).toBeGreaterThan(-1);
    expect(fcIdx).toBeGreaterThan(tpIdx);
    expect(fcIdx).toBeLessThan(logIdx);
  });

  test("is hidden in FTMS mode", () => {
    const html = renderHTML("ftms");
    expect(html).not.toContain('data-testid="force-curve"');
  });
});
