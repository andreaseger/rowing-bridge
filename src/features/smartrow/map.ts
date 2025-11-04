import type { SmartRowValues } from "./parser";
import { addDerivedDataToTelemetry, type Telemetry } from "../common";

export function mapSmartRowToTelemetry(v: SmartRowValues, now: number = Date.now()): Telemetry {
  return addDerivedDataToTelemetry({
    timestampMs: now,
    elapsedTimeSeconds: v.elapsedtime,
    distanceMeters: v.total_distance_m,

    strokeCount: v.total_strokes,
    strokeRateSpm: v.stroke_rate,

    paceSecondsPer500m: v.pace_inst,
    avgPaceSecondsPer500m: v.pace_avg,

    powerWatts: v.watts,
    avgPowerWatts: v.watts_avg,

    energyTotalKcal: v.total_kcal,
    forceNewtons: v.force,

    workJoules: v.work,
    strokeLengthMeters: v.stroke_length ? v.stroke_length / 100 : 0,
  });
}
