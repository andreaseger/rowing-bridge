import { describe, test, expect } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import App from "./App";

function renderHTML(mode?: "smartrow" | "ftms") {
  return renderToStaticMarkup(<App initialMode={mode} />);
}

describe("App UI modes and telemetry panel", () => {
  test("Page container is responsive and constrained in width", () => {
    const html = renderHTML("smartrow");
    // first container div should include max width constraint and full width
    expect(html).toMatch(/<div[^>]*class="[^"]*max-w-screen-lg[^"]*"/);
    expect(html).toMatch(/<div[^>]*class="[^"]*w-full[^"]*"/);
    expect(html).toMatch(/<div[^>]*class="[^"]*mx-auto[^"]*"/);
  });
  test("Unified Start/Stop present and recorder controls visible", () => {
    const html = renderHTML("smartrow");
    expect(html).toContain(">Start<");
    expect(html).toContain(">Stop<");
    expect(html).toContain(">Start Rec<");
    expect(html).toContain(">Stop Rec<");
    expect(html).toContain(">Download Rec<");
  });

  test("Unified Start/Stop present in FTMS mode and recorder controls visible", () => {
    const html = renderHTML("ftms");
    expect(html).toContain(">Start<");
    expect(html).toContain(">Stop<");
    // Recorder controls are global
    expect(html).toContain(">Start Rec<");
    expect(html).toContain(">Stop Rec<");
    expect(html).toContain(">Download Rec<");
  });

  test("Telemetry panel is always visible", () => {
    const html = renderHTML("smartrow");
    expect(html).toMatch(/data-testid="telemetry-panel"/);
  });

  test("Log is collapsible and collapsed by default", () => {
    const html = renderHTML("smartrow");
    // Header should be present, content wrapper should be absent when collapsed by default
    expect(html).toContain(">Log<");
    // The log items container class should not be present when collapsed
    expect(html).not.toContain("max-h-48");
  });

  test("ANT+ Start button disabled when no dongle connected", () => {
    const html = renderHTML("smartrow");
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Start Broadcasting</);
  });
});

describe("Unified controls and status", () => {
  test("Start/Stop buttons are present in both modes", () => {
    const smartrow = renderHTML("smartrow");
    expect(smartrow).toContain(">Start<");
    expect(smartrow).toContain(">Stop<");

    const ftms = renderHTML("ftms");
    expect(ftms).toContain(">Start<");
    expect(ftms).toContain(">Stop<");
  });

  test("ANT+ broadcasting controls are next to Start/Stop", () => {
    const html = renderHTML("smartrow");
    expect(html).toContain(">Start Broadcasting<");
    expect(html).toContain(">Stop Broadcasting<");
  });

  test("Mode switch control exists at bottom and defaults to SmartRow", () => {
    const html = renderHTML();
    // Bottom switch label and active state hint
    expect(html).toContain(">Mode<");
    // The initialMode default is smartrow; we expect a visual cue in markup
    expect(html).toMatch(/SmartRow<\/button>/);
  });

  test("StatusBar consolidates status info", () => {
    const html = renderHTML("smartrow");
    expect(html).toContain("Status:");
    // Should include ws: status and device status keywords in one area
    expect(html).toMatch(/ws:/);
  });
});
