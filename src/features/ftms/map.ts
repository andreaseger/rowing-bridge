import type { FtmsRowingData } from "./parser";
import { addDerivedDataToTelemetry, type Telemetry } from "../common";
export function mapFtmsToTelemetry(v: FtmsRowingData, now: number = Date.now()): Telemetry {
  return addDerivedDataToTelemetry({
    timestampMs: now,
    elapsedTimeSeconds: v.elapsedTime_s,
    distanceMeters: v.totalDistanceMeters,

    strokeCount: v.strokeCount,
    strokeRateSpm: v.strokeRateSpm,

    paceSecondsPer500m: v.instantaneousPace_s_per_500m,
    avgPaceSecondsPer500m: v.averagePace_s_per_500m,

    powerWatts: v.instantaneousPowerWatts,
    avgPowerWatts: v.averagePowerWatts,

    energyTotalKcal: v.totalEnergy_kcal,
    energyPerHourKcal: v.energyPerHour_kcal,
    energyPerMinuteKcal: v.energyPerMinute_kcal,
  });
}
