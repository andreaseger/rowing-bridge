import { describe, test, expect } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { TelemetryPanel } from "../frontend/components/TelemetryPanel";

describe("TelemetryPanel layout", () => {
  test("renders rows in requested order with labels", () => {
    const html = renderToStaticMarkup(
      <TelemetryPanel
        data={{
          timestamp_ms: 0,
          strokeRate_spm: 28,
          strokeCount: 100,
          distance_m: 1234,
          pace_s_500m: 120,
          power_w: 220,
          avgPower_w: 200,
          work_j: 300,
          strokeLength_m: 1.23,
          speed_ms: 3.5,
          calories_kcal: 10,
          heartRate_bpm: 150,
          elapsedTime_s: 65,
        }}
      />,
    );

    // First row labels
    expect(html).toContain(">Elapsed<");
    expect(html).toContain(">Distance<");
    expect(html).toContain(">Pace<");
    // Second row labels
    expect(html).toContain(">Power<");
    expect(html).toContain(">Avg Power<");
    expect(html).toContain(">Work<");
    // Third row labels
    expect(html).toContain(">Strokes<");
    expect(html).toContain(">Stroke Rate<");
    expect(html).toContain(">Stroke Length<");
    // Fourth row labels
    expect(html).toContain(">Speed<");
    expect(html).toContain(">Calories<");
    expect(html).toContain(">HR<");
  });
});
