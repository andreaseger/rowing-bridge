import type { SmartRowValues } from "./parser";

export type Telemetry = {
  timestamp_ms: number;
  strokeRate_spm: number;
  strokeCount: number;
  distance_m?: number;
  pace_s_500m?: number;
  power_w?: number;
  avgPower_w?: number;
  heartRate_bpm?: number;
  energy_total_kcal?: number;
  avgPace_s_500m?: number;
  strokeLength_m?: number;
  speed_ms?: number;
};

export function mapSmartRowToTelemetry(v: SmartRowValues, now: number = Date.now()): Telemetry {
  return {
    timestamp_ms: now,
    strokeRate_spm: v.stroke_rate,
    strokeCount: v.total_strokes,
    distance_m: v.total_distance_m,
    pace_s_500m: v.pace_inst || undefined,
    power_w: v.watts || undefined,
    avgPower_w: v.watts_avg || undefined,
    energy_total_kcal: v.total_kcal || undefined,
    avgPace_s_500m: v.pace_avg || undefined,
    strokeLength_m: v.stroke_length ? v.stroke_length / 100 : undefined,
    speed_ms: v.speed ? v.speed / 100 : undefined,
  };
}


