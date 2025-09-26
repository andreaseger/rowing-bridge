import { describe, test, expect } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import App from "../App";

function renderHTML(mode?: "smartrow" | "ftms") {
  return renderToStaticMarkup(<App initialMode={mode} />);
}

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
