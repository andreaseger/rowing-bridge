import { describe, test, expect } from "bun:test";
import { renderToStaticMarkup } from "preact-render-to-string";
import React from "react";

import TelemetryPanel from "./TelemetryPanel";

describe("TelemetryPanel defaults and fields", () => {
  test("renders zeros for all numeric fields when data is null", () => {
    const html = renderToStaticMarkup(<TelemetryPanel data={null} />);
    // Should not show "No telemetry yet"
    expect(html).not.toContain("No telemetry yet");
    // Should not render the Source label
    expect(html).not.toContain(">Source<");

    // Expect visible zeros and formatted pace
    expect(html).toContain(">0 spm<");
    expect(html).toContain(">0 W<");
    expect(html).toContain(">0 m<");
    expect(html).toContain(">0<"); // for strokes
    // Elapsed is now formatted as mm:ss
    expect(html).toContain(">0:00<");
    expect(html).toContain(">0 kcal<");
    // Default pace when missing or zero should be "-" per formatter
    expect(html).toContain(">-</");
  });

  test("renders provided values and still omits source", () => {
    const html = renderToStaticMarkup(
      <TelemetryPanel
        data={{
          timestampMs: Date.now(),
          strokeRateSpm: 28,
          strokeCount: 132,
          powerWatts: 210,
          distanceMeters: 1234,
          elapsedTimeSeconds: 65,
          heartRateBpm: 155,
        }}
      />,
    );
    expect(html).not.toContain(">Source<");
    expect(html).toContain(">28 spm<");
    expect(html).toContain(">210 W<");
    expect(html).toContain(">1234 m<");
    expect(html).toContain(">132<");
    // 65 seconds formats to 1:05
    expect(html).toContain(">1:05<");
    expect(html).toContain(">— kcal<");
  });
});

describe("TelemetryPanel layout", () => {
  test("renders rows in requested order with labels", () => {
    const html = renderToStaticMarkup(
      <TelemetryPanel
        data={{
          timestampMs: 0,
          strokeRateSpm: 28,
          strokeCount: 100,
          distanceMeters: 1234,
          paceSecondsPer500m: 120,
          powerWatts: 220,
          avgPowerWatts: 200,
          workJoules: 300,
          strokeLengthMeters: 1.23,
          speedMetersPerSecond: 3.5,
          elapsedTimeSeconds: 65,
        }}
      />,
    );

    // First row labels
    expect(html).toContain(">Elapsed<");
    expect(html).toContain(">Distance<");
    expect(html).toContain(">Calories<");
    // Second row labels
    expect(html).toContain(">Power<");
    expect(html).toContain(">Avg Power<");
    expect(html).toContain(">Work<");
    // Third row labels
    expect(html).toContain(">Strokes<");
    expect(html).toContain(">Stroke Rate<");
    expect(html).toContain(">Stroke Length<");
    // Fourth row labels
    expect(html).toContain(">Pace<");
    expect(html).toContain(">Avg Pace<");
    expect(html).toContain(">Speed<");
  });
});
