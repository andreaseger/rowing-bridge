import type { FtmsRowingData } from "./parser";

export type Telemetry = {
  timestamp_ms: number;
  strokeRate_spm: number;
  strokeCount: number;
  distance_m?: number;
  pace_s_500m?: number;
  avgPace_s_500m?: number;
  power_w?: number;
  avgPower_w?: number;
  energy_total_kcal?: number;
  energy_per_hour_kcal?: number;
  energy_per_min_kcal?: number;
  heartRate_bpm?: number;
  met?: number;
  elapsedTime_s?: number;
  remainingTime_s?: number;
  resistance?: number;
};

export function mapFtmsToTelemetry(v: FtmsRowingData, now: number = Date.now()): Telemetry {
  return {
    timestamp_ms: now,
    strokeRate_spm: v.strokeRateSpm,
    strokeCount: v.strokeCount,
    distance_m: v.totalDistanceMeters,
    pace_s_500m: v.instantaneousPace_s_per_500m,
    avgPace_s_500m: v.averagePace_s_per_500m,
    power_w: v.instantaneousPowerWatts,
    avgPower_w: v.averagePowerWatts,
    energy_total_kcal: v.totalEnergy_kcal,
    energy_per_hour_kcal: v.energyPerHour_kcal,
    energy_per_min_kcal: v.energyPerMinute_kcal,
    heartRate_bpm: v.heartRate_bpm,
    met: v.met,
    elapsedTime_s: v.elapsedTime_s,
    remainingTime_s: v.remainingTime_s,
    resistance: v.resistanceLevel,
  };
}
