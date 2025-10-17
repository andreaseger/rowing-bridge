import React, { memo } from "react";

import { formatElapsedCompact, formatPaceSecondsPer500m, formatSpeed } from "../utils/format";

import type { UnifiedTelemetry } from "@/features";

const formatPace = formatPaceSecondsPer500m;
const formatElapsed = formatElapsedCompact;

const telemetryPanelComponent = ({ data }: { data: UnifiedTelemetry | null }) => {
  const d = data ?? {
    timestampMs: Date.now(),
    strokeRateSpm: 0,
    strokeCount: 0,
    powerWatts: 0,
    avgPowerWatts: 0,
    paceSecondsPer500m: undefined,
    avgPaceSecondsPer500m: undefined,
    distanceMeters: 0,
    elapsedTimeSeconds: 0,
    heartRateBpm: 0,
    workJoules: 0,
    strokeLengthMeters: 0,
    speedMetersPerSecond: 0,
    energyTotalKcal: 0,
  };
  return (
    <div
      data-testid="telemetry-panel"
      className="rounded border border-[var(--bg-highlight)] bg-[var(--bg)] p-1 lg:p-3 text-sm text-[var(--text-primary)]"
    >
      <div className="grid grid-cols-4 gap-1 lg:grid-cols-3 lg:gap-4">
        {/* 
        on mobile:
        Row 1: Elapsed, Distance, Calories, Work
        Row 2: Power, Avg Power, Strokes, Stroke Rate
        Row 3: Stroke Length, Pace, Avg Pace, Speed

        on desktop:
        Row 1: Elapsed, Distance, Calories
        Row 2: Work, Power, Avg Power
        Row 3: Strokes, Stroke Rate, Stroke Length
        Row 4: Pace, Avg Pace, Speed
         */}
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Elapsed</div>
          <div className="text-sm lg:text-base font-semibold">{formatElapsed(d.elapsedTimeSeconds)}</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Distance</div>
          <div className="text-sm lg:text-base font-semibold">{d.distanceMeters ?? 0} m</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Calories</div>
          <div className="text-sm lg:text-base font-semibold">{d.energyTotalKcal ?? 0} kcal</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Work</div>
          <div className="text-sm lg:text-base font-semibold">{d.workJoules ?? 0} J</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Power</div>
          <div className="text-sm lg:text-base font-semibold">{d.powerWatts ?? 0} W</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Avg Power</div>
          <div className="text-sm lg:text-base font-semibold">{d.avgPowerWatts ?? 0} W</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Strokes</div>
          <div className="text-sm lg:text-base font-semibold">{d.strokeCount ?? 0}</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Stroke Rate</div>
          <div className="text-sm lg:text-base font-semibold">{d.strokeRateSpm ?? 0} spm</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Stroke Length</div>
          <div className="text-sm lg:text-base font-semibold">{d.strokeLengthMeters ?? 0} m</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Pace</div>
          <div className="text-sm lg:text-base font-semibold">{formatPace(d.paceSecondsPer500m)}</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Avg Pace</div>
          <div className="text-sm lg:text-base font-semibold">{formatPace(d.avgPaceSecondsPer500m)}</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Speed</div>
          <div className="text-sm lg:text-base font-semibold">{formatSpeed(d.speedMetersPerSecond)}</div>
        </div>
      </div>
    </div>
  );
};

export default memo(telemetryPanelComponent);
