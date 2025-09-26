import { describe, test, expect } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ReplayPage } from "../frontend/replay/ui";

function renderHTML() {
  return renderToStaticMarkup(<ReplayPage />);
}

describe("ReplayPage UI", () => {
  test("renders drop zone and controls and panels", () => {
    const html = renderHTML();
    expect(html).toMatch(/data-testid="replay-dropzone"/);
    expect(html).toContain(">Start<");
    expect(html).toContain(">Stop<");
    expect(html).toContain(">Reset<");
    expect(html).toMatch(/data-testid="circular-gauge"/);
    expect(html).toMatch(/data-testid="telemetry-panel"/);
    expect(html).toMatch(/data-testid="force-curve"/);
  });
});
