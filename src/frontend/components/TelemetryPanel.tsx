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
      className="rounded border border-[var(--bg-highlight)] bg-[var(--bg)] p-3 text-sm text-[var(--text-primary)]"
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
          <div className="text-sm font-semibold lg:text-base">
            {formatElapsed(d.elapsedTimeSeconds)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Distance</div>
          <div className="text-sm font-semibold lg:text-base">{d.distanceMeters ?? "—"} m</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Calories</div>
          <div className="text-sm font-semibold lg:text-base">{d.energyTotalKcal ?? "—"} kcal</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Work</div>
          <div className="text-sm font-semibold lg:text-base">{d.workJoules ?? "—"} J</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Power</div>
          <div className="text-sm font-semibold lg:text-base">{d.powerWatts ?? "—"} W</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Avg Power</div>
          <div className="text-sm font-semibold lg:text-base">{d.avgPowerWatts ?? "—"} W</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Strokes</div>
          <div className="text-sm font-semibold lg:text-base">{d.strokeCount ?? "—"}</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Stroke Rate</div>
          <div className="text-sm font-semibold lg:text-base">{d.strokeRateSpm ?? "—"} spm</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Stroke Length</div>
          <div className="text-sm font-semibold lg:text-base">{d.strokeLengthMeters ?? "—"} m</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Pace</div>
          <div className="text-sm font-semibold lg:text-base">
            {formatPace(d.paceSecondsPer500m)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Avg Pace</div>
          <div className="text-sm font-semibold lg:text-base">
            {formatPace(d.avgPaceSecondsPer500m)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Speed</div>
          <div className="text-sm font-semibold lg:text-base">
            {formatSpeed(d.speedMetersPerSecond)}
          </div>
        </div>
      </div>
    </div>
  );
};

export default memo(telemetryPanelComponent);
