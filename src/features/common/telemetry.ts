// Unified Telemetry type (aligns with /spec/schemas/telemetry.json)
export type Telemetry = {
  timestamp_ms: number;
  strokeRate_spm: number;
  strokeCount: number;
  distance_m?: number;
  pace_s_500m?: number;
  avgPace_s_500m?: number;
  speed_ms?: number;
  power_w?: number;
  avgPower_w?: number;
  work_j?: number;
  force?: number;
  energy_total_kcal?: number;
  energy_per_hour_kcal?: number;
  energy_per_min_kcal?: number;
  totalTime_s?: number;
  elapsedTime_s?: number;
  strokeLength_m?: number;
  heartRate_bpm?: number;
};

export type UnifiedTelemetry = Telemetry & { source?: "smartrow" | "ftms" };

export function addDerivedDataToTelemetry(telemetry: Telemetry): Telemetry {
  // speed in m/s derived from pace in s/500m
  const speed_ms =
    telemetry.pace_s_500m !== undefined && telemetry.pace_s_500m !== 0
      ? 500 / telemetry.pace_s_500m
      : 0;

  return {
    ...telemetry,
    speed_ms: speed_ms,
  };
}
