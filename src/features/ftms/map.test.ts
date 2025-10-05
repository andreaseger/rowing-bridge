import { test, expect } from "bun:test";

import { mapFtmsToTelemetry } from "./map.ts";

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
    elapsedTime_s: 90,
    remainingTime_s: 300,
    resistanceLevel: 10,
  } as any;
  const out = mapFtmsToTelemetry(sample, now);
  expect(out.timestampMs).toBe(now);
  expect(out.strokeRateSpm).toBe(28);
  expect(out.strokeCount).toBe(123);
  expect(out.distanceMeters).toBe(456);
  expect(out.paceSecondsPer500m).toBe(120);
  expect(out.avgPaceSecondsPer500m).toBe(130);
  expect(out.powerWatts).toBe(200);
  expect(out.avgPowerWatts).toBe(180);
  expect(out.energyTotalKcal).toBe(50);
  expect(out.energyPerHourKcal).toBe(600);
  expect(out.energyPerMinuteKcal).toBe(10);
  expect(out.elapsedTimeSeconds).toBe(90);
});
