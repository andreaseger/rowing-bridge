// Unified Telemetry type (aligns with /app/spec/schemas/telemetry.json)
export type Telemetry = {
  timestamp_ms: number;
  sampleIndex?: number;
  strokeRate_spm: number;
  strokeCount: number;
  distance_m?: number;
  pace_s_500m?: number;
  avgPace_s_500m?: number;
  power_w?: number;
  avgPower_w?: number;
  // Work in Joules for the current stroke/sample (SmartRow reports in 0.1J; parser scales)
  work_j?: number;
  dragFactor?: number;
  heartRate_bpm?: number;
  calories_kcal?: number;
  energy_total_kcal?: number;
  energy_per_hour_kcal?: number;
  energy_per_min_kcal?: number;
  met?: number;
  totalTime_s?: number;
  elapsedTime_s?: number;
  remainingTime_s?: number;
  resistance?: number;
  strokeLength_m?: number;
  speed_ms?: number;
};

export type UnifiedTelemetry = Telemetry & { source?: "smartrow" | "ftms" };
