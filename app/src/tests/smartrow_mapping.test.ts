import { test, expect } from "bun:test";
import { INITIAL_VALUES, type SmartRowValues } from "../frontend/smartrow/parser";
import { mapSmartRowToTelemetry } from "../frontend/smartrow/map";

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


