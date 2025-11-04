import { test, expect } from "bun:test";

import { mapSmartRowToTelemetry } from "./map";
import { INITIAL_VALUES, type SmartRowValues } from "./parser";

test("mapSmartRowToTelemetry maps basic fields", () => {
  const v: SmartRowValues = {
    ...INITIAL_VALUES,
    stroke_rate: 28,
    total_strokes: 123,
    total_distance_m: 456,
    pace_inst: 120,
    watts: 200,
    watts_avg: 180,
    total_kcal: 50,
    pace_avg: 130,
    stroke_length: 120, // cm
  } as any;
  const t = 1700000000000;
  const out = mapSmartRowToTelemetry(v, t);
  expect(out.timestampMs).toBe(t);
  expect(out.strokeRateSpm).toBe(28);
  expect(out.strokeCount).toBe(123);
  expect(out.distanceMeters).toBe(456);
  expect(out.paceSecondsPer500m).toBe(120);
  expect(out.powerWatts).toBe(200);
  expect(out.avgPowerWatts).toBe(180);
  expect(out.energyTotalKcal).toBe(50);
  expect(out.avgPaceSecondsPer500m).toBe(130);
  expect(out.strokeLengthMeters).toBeCloseTo(1.2);
});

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
  expect(telemetry.workJoules).toBe(23.4);
});
