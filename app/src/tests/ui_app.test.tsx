import { describe, test, expect } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import App from "../App";

function renderHTML(mode?: "smartrow" | "ftms") {
  return renderToStaticMarkup(<App initialMode={mode} />);
}

describe("App UI modes and telemetry panel", () => {
  test("Page container has 3/4-approx viewport width (85vw currently)", () => {
    const html = renderHTML("smartrow");
    // first container div should include w-[85vw]
    expect(html).toMatch(/<div[^>]*class="[^"]*w-\[85vw\][^"]*"/);
  });
  test("SmartRow mode shows only SmartRow controls; FTMS hidden", () => {
    const html = renderHTML("smartrow");
    expect(html).toContain(">SmartRow<");
    expect(html).toContain(">FTMS<");

    expect(html).toContain(">Connect SmartRow<");
    expect(html).toContain(">Disconnect<");

    expect(html).toContain(">Start Rec<");
    expect(html).toContain(">Stop Rec<");
    expect(html).toContain(">Download Rec<");

    expect(html).not.toContain(">Connect FTMS<");
    expect(html).not.toContain(">Disconnect FTMS<");
    expect(html).not.toContain(">Start FTMS<");
    expect(html).not.toContain(">Stop FTMS<");
  });

  test("FTMS mode shows only FTMS controls; SmartRow hidden", () => {
    const html = renderHTML("ftms");

    expect(html).toContain(">Connect FTMS<");
    expect(html).toContain(">Disconnect FTMS<");
    expect(html).toContain(">Start FTMS<");
    expect(html).toContain(">Stop FTMS<");

    expect(html).not.toContain(">Connect SmartRow<");
    expect(html).not.toContain(">Disconnect<");
    // Recorder controls are global and should be visible in FTMS mode too
    expect(html).toContain(">Start Rec<");
    expect(html).toContain(">Stop Rec<");
    expect(html).toContain(">Download Rec<");

    // WebSocket connect/disconnect buttons were removed - connection is now automatic
    expect(html).not.toContain(">Connect WS<");
    expect(html).not.toContain(">Disconnect WS<");
  });

  test("Telemetry panel is always visible and has fixed height", () => {
    const html = renderHTML("smartrow");
    expect(html).toMatch(/data-testid="telemetry-panel"/);
    expect(html).toMatch(
      /<div[^>]*data-testid="telemetry-panel"[^>]*class="[^"]*overflow-auto[^"]*"/,
    );
    expect(html).toMatch(/<div[^>]*data-testid="telemetry-panel"[^>]*class="[^"]*h-48[^"]*"/);
  });

  test("ANT+ Start button disabled when no dongle connected", () => {
    const html = renderHTML("smartrow");
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Start Broadcasting</);
  });
});
