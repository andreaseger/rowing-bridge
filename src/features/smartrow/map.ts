import type { SmartRowValues } from "./parser";
import type { Telemetry } from "../common";
export function mapSmartRowToTelemetry(v: SmartRowValues, now: number = Date.now()): Telemetry {
  return {
    timestamp_ms: now,
    strokeRate_spm: v.stroke_rate,
    strokeCount: v.total_strokes,
    distance_m: v.total_distance_m,
    pace_s_500m: v.pace_inst || undefined,
    power_w: v.watts || undefined,
    avgPower_w: v.watts_avg || undefined,
    work_j: v.work,
    energy_total_kcal: v.total_kcal || undefined,
    avgPace_s_500m: v.pace_avg || undefined,
    strokeLength_m: v.stroke_length ? v.stroke_length / 100 : undefined,
    speed_ms: v.speed ? v.speed / 100 : undefined,
    force: v.force,
    elapsedTime_s: v.elapsedtime,
  };
}
