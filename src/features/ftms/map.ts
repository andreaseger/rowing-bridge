import type { FtmsRowingData } from "./parser";
import { addDerivedDataToTelemetry, type Telemetry } from "../common";
export function mapFtmsToTelemetry(v: FtmsRowingData, now: number = Date.now()): Telemetry {
  return addDerivedDataToTelemetry({
    timestampMs: now,
    elapsedTimeSeconds: v.elapsedTimeSeconds,
    distanceMeters: v.totalDistanceMeters,

    strokeCount: v.strokeCount,
    strokeRateSpm: v.strokeRateSpm,

    paceSecondsPer500m: v.instantaneousPaceSecondsPer500m,
    avgPaceSecondsPer500m: v.averagePaceSecondsPer500m,

    powerWatts: v.instantaneousPowerWatts,
    avgPowerWatts: v.averagePowerWatts,

    energyTotalKcal: v.totalEnergyKcal,
    energyPerHourKcal: v.energyPerHourKcal,
    energyPerMinuteKcal: v.energyPerMinuteKcal,
  });
}
