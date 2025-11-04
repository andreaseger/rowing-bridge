// Unified Telemetry type (aligns with /spec/schemas/telemetry.json)
export type Telemetry = {
  timestampMs: number;
  strokeRateSpm: number;
  strokeCount: number;
  distanceMeters?: number;
  paceSecondsPer500m?: number;
  avgPaceSecondsPer500m?: number;
  speedMetersPerSecond?: number;
  powerWatts?: number;
  avgPowerWatts?: number;
  workJoules?: number;
  forceNewtons?: number;
  energyTotalKcal?: number;
  energyPerHourKcal?: number;
  energyPerMinuteKcal?: number;
  totalTimeSeconds?: number;
  elapsedTimeSeconds?: number;
  strokeLengthMeters?: number;
  heartRateBpm?: number;
};

export type UnifiedTelemetry = Telemetry & { source?: "smartrow" | "ftms" };

export function addDerivedDataToTelemetry(telemetry: Telemetry): Telemetry {
  // speed in m/s derived from pace in s/500m
  const speedMetersPerSecond =
    telemetry.paceSecondsPer500m !== undefined && telemetry.paceSecondsPer500m !== 0
      ? 500 / telemetry.paceSecondsPer500m
      : 0;

  return {
    ...telemetry,
    speedMetersPerSecond: speedMetersPerSecond,
  };
}
