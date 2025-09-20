import { describe, test, expect } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import App from "../App";

function renderHTML(mode?: "smartrow" | "ftms") {
  return renderToStaticMarkup(<App initialMode={mode} />);
}

describe("App UI modes and telemetry panel", () => {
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
    expect(html).not.toContain(">Start Rec<");
    expect(html).not.toContain(">Stop Rec<");
    expect(html).not.toContain(">Download Rec<");

    expect(html).toContain(">Connect WS<");
    expect(html).toContain(">Disconnect WS<");
  });

  test("Telemetry panel is always visible and has fixed height", () => {
    const html = renderHTML("smartrow");
    expect(html).toMatch(/<pre[^>]*class="[^"]*overflow-auto[^"]*"/);
    expect(html).toMatch(/<pre[^>]*class="[^"]*h-48[^"]*"/);
  });
});
