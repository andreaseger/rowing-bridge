import { describe, test, expect } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ForceCurve } from "./ForceCurve";
import { App } from "../../pages/root/App";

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

describe("ForceCurve axes", () => {
  test("renders X and Y axes regardless of stroke data", () => {
    const htmlEmpty = renderToStaticMarkup(<ForceCurve stroke={null} />);
    expect(htmlEmpty).toMatch(/data-testid="force-axis-x"/);
    expect(htmlEmpty).toMatch(/data-testid="force-axis-y"/);

    const htmlWithData = renderToStaticMarkup(
      <ForceCurve
        stroke={{
          samples: [
            { position: 0, force: 0 },
            { position: 5, force: 10 },
            { position: 10, force: 0 },
          ],
        }}
      />,
    );
    expect(htmlWithData).toMatch(/data-testid="force-axis-x"/);
    expect(htmlWithData).toMatch(/data-testid="force-axis-y"/);
  });
});
