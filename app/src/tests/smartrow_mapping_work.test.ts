import { describe, test, expect } from "bun:test";

import { mapSmartRowToTelemetry } from "../frontend/smartrow/map";

describe("SmartRow mapping includes work_j", () => {
  test("maps work (0.1J) to work_j in telemetry", () => {
    const telemetry = mapSmartRowToTelemetry(
      {
        stroke_rate: 30,
        total_strokes: 10,
        total_distance_m: 100,
        watts: 200,
        watts_avg: 180,
        total_kcal: 5,
        pace_avg: 150,
        work: 23.4,
        stroke_length: 110,
        force: 0,
        pace_inst: 150,
        speed: 300,
      } as any,
      0,
    );
    expect(telemetry.work_j).toBe(23.4);
  });
});
