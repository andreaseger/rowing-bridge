import { describe, test, expect } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { TelemetryPanel } from "../frontend/components/TelemetryPanel";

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
    expect(html).toContain(">0 bpm<");
    // Default pace when missing or zero should be "-" per formatter
    expect(html).toContain(">-</");
  });

  test("renders provided values and still omits source", () => {
    const html = renderToStaticMarkup(
      <TelemetryPanel
        data={{
          timestamp_ms: Date.now(),
          strokeRate_spm: 28,
          strokeCount: 132,
          power_w: 210,
          distance_m: 1234,
          elapsedTime_s: 65,
          heartRate_bpm: 155,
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
    expect(html).toContain(">155 bpm<");
  });
});
