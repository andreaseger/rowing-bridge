import { test, expect } from "bun:test";

import { mapFtmsToTelemetry } from "../frontend/ftms/map.ts";

test("mapFtmsToTelemetry maps basic FTMS fields to unified telemetry", () => {
  const now = 1700000000000;
  const sample = {
    strokeRateSpm: 28,
    strokeCount: 123,
    totalDistanceMeters: 456,
    instantaneousPace_s_per_500m: 120,
    averagePace_s_per_500m: 130,
    instantaneousPowerWatts: 200,
    averagePowerWatts: 180,
    totalEnergy_kcal: 50,
    energyPerHour_kcal: 600,
    energyPerMinute_kcal: 10,
    heartRate_bpm: 150,
    met: 8.5,
    elapsedTime_s: 90,
    remainingTime_s: 300,
    resistanceLevel: 10,
  } as any;
  const out = mapFtmsToTelemetry(sample, now);
  expect(out.timestamp_ms).toBe(now);
  expect(out.strokeRate_spm).toBe(28);
  expect(out.strokeCount).toBe(123);
  expect(out.distance_m).toBe(456);
  expect(out.pace_s_500m).toBe(120);
  expect(out.avgPace_s_500m).toBe(130);
  expect(out.power_w).toBe(200);
  expect(out.avgPower_w).toBe(180);
  expect(out.energy_total_kcal).toBe(50);
  expect(out.energy_per_hour_kcal).toBe(600);
  expect(out.energy_per_min_kcal).toBe(10);
  expect(out.heartRate_bpm).toBe(150);
  expect(out.met).toBeCloseTo(8.5);
  expect(out.elapsedTime_s).toBe(90);
  expect(out.remainingTime_s).toBe(300);
  expect(out.resistance).toBe(10);
});
