import type { FtmsRowingData } from "./parser";
import { addDerivedDataToTelemetry, type Telemetry } from "../common";

/**
 * @param previous last emitted telemetry; supplies stroke rate/count for split
 * Data Records (More Data flag set) that do not carry those fields.
 */
export function mapFtmsToTelemetry(
  v: FtmsRowingData,
  now: number = Date.now(),
  previous?: Pick<Telemetry, "strokeRateSpm" | "strokeCount">,
): Telemetry {
  return addDerivedDataToTelemetry({
    timestampMs: now,
    elapsedTimeSeconds: v.elapsedTimeSeconds,
    distanceMeters: v.totalDistanceMeters,

    strokeCount: v.strokeCount ?? previous?.strokeCount ?? 0,
    strokeRateSpm: v.strokeRateSpm ?? previous?.strokeRateSpm ?? 0,

    paceSecondsPer500m: v.instantaneousPaceSecondsPer500m,
    avgPaceSecondsPer500m: v.averagePaceSecondsPer500m,

    powerWatts: v.instantaneousPowerWatts,
    avgPowerWatts: v.averagePowerWatts,

    energyTotalKcal: v.totalEnergyKcal,
    energyPerHourKcal: v.energyPerHourKcal,
    energyPerMinuteKcal: v.energyPerMinuteKcal,
  });
}
