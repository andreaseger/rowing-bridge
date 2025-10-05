import type { SmartRowValues } from "./parser";
import { addDerivedDataToTelemetry, type Telemetry } from "../common";

export function mapSmartRowToTelemetry(v: SmartRowValues, now: number = Date.now()): Telemetry {
  return addDerivedDataToTelemetry({
    timestamp_ms: now,
    elapsedTime_s: v.elapsedtime,
    distance_m: v.total_distance_m,

    strokeCount: v.total_strokes,
    strokeRate_spm: v.stroke_rate,

    pace_s_500m: v.pace_inst,
    avgPace_s_500m: v.pace_avg,

    power_w: v.watts,
    avgPower_w: v.watts_avg,

    energy_total_kcal: v.total_kcal,
    force: v.force,

    work_j: v.work,
    strokeLength_m: v.stroke_length ? v.stroke_length / 100 : 0,
  });
}
