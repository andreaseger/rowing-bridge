import { test, expect } from "bun:test";

import { mapFtmsToTelemetry } from "./map.ts";

test("mapFtmsToTelemetry maps basic FTMS fields to unified telemetry", () => {
  const now = 1700000000000;
  const sample = {
    strokeRateSpm: 28,
    strokeCount: 123,
    totalDistanceMeters: 456,
    instantaneousPaceSecondsPer500m: 120,
    averagePaceSecondsPer500m: 130,
    instantaneousPowerWatts: 200,
    averagePowerWatts: 180,
    totalEnergyKcal: 50,
    energyPerHourKcal: 600,
    energyPerMinuteKcal: 10,
    heartRateBpm: 150,
    elapsedTimeSeconds: 90,
    remainingTimeSeconds: 300,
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

test("mapFtmsToTelemetry keeps previous stroke rate/count for split records", () => {
  const out = mapFtmsToTelemetry({ flags: 1, moreData: true, instantaneousPowerWatts: 150 }, 1, {
    strokeRateSpm: 24,
    strokeCount: 42,
  });
  expect(out.strokeRateSpm).toBe(24);
  expect(out.strokeCount).toBe(42);
  expect(out.powerWatts).toBe(150);
});
