import type { FtmsRowingData } from "./parser";
import { addDerivedDataToTelemetry, type Telemetry } from "../common";
export function mapFtmsToTelemetry(v: FtmsRowingData, now: number = Date.now()): Telemetry {
  return addDerivedDataToTelemetry({
    timestamp_ms: now,
    elapsedTime_s: v.elapsedTime_s,
    distance_m: v.totalDistanceMeters,

    strokeCount: v.strokeCount,
    strokeRate_spm: v.strokeRateSpm,

    pace_s_500m: v.instantaneousPace_s_per_500m,
    avgPace_s_500m: v.averagePace_s_per_500m,

    power_w: v.instantaneousPowerWatts,
    avgPower_w: v.averagePowerWatts,

    energy_total_kcal: v.totalEnergy_kcal,
    energy_per_hour_kcal: v.energyPerHour_kcal,
    energy_per_min_kcal: v.energyPerMinute_kcal,
  });
}
