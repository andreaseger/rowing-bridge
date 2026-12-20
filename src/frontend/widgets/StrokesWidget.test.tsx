import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "preact-render-to-string";

import { StrokesWidget } from "./StrokesWidget";
import { DEFAULT_SETTINGS } from "../settings";

const targets = DEFAULT_SETTINGS.targets;

describe("StrokesWidget", () => {
  test("shows current and average power when given the current power", () => {
    const html = renderToStaticMarkup(
      <StrokesWidget strokes={[]} avgWatts={116.4} watts={122} targets={targets} />,
    );
    expect(html).toContain('data-testid="strokes-power"');
    expect(html).toMatch(/data-testid="power-now"[^>]*>122</);
    expect(html).toMatch(/data-testid="power-avg"[^>]*>116</);
  });

  test("leaves the power readout out without the current power", () => {
    const html = renderToStaticMarkup(
      <StrokesWidget strokes={[]} avgWatts={116} targets={targets} />,
    );
    expect(html).not.toContain('data-testid="strokes-power"');
  });
});
