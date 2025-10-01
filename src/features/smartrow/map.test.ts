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
    speed: 300, // cm/s
  } as any;
  const t = 1700000000000;
  const out = mapSmartRowToTelemetry(v, t);
  expect(out.timestamp_ms).toBe(t);
  expect(out.strokeRate_spm).toBe(28);
  expect(out.strokeCount).toBe(123);
  expect(out.distance_m).toBe(456);
  expect(out.pace_s_500m).toBe(120);
  expect(out.power_w).toBe(200);
  expect(out.avgPower_w).toBe(180);
  expect(out.energy_total_kcal).toBe(50);
  expect(out.avgPace_s_500m).toBe(130);
  expect(out.strokeLength_m).toBeCloseTo(1.2);
  expect(out.speed_ms).toBeCloseTo(3.0);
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
  expect(telemetry.work_j).toBe(23.4);
});
