import React from "react";

import type { UnifiedTelemetry } from "../../features/common";
import { formatElapsedCompact, formatPaceSecondsPer500m, formatSpeed } from "../utils/format";

const formatPace = formatPaceSecondsPer500m;
const formatElapsed = formatElapsedCompact;

export function TelemetryPanel({ data }: { data: UnifiedTelemetry | null }) {
  const d = data ?? {
    timestamp_ms: Date.now(),
    strokeRate_spm: 0,
    strokeCount: 0,
    power_w: 0,
    avgPower_w: 0,
    pace_s_500m: undefined,
    avgPace_s_500m: undefined,
    distance_m: 0,
    elapsedTime_s: 0,
    heartRate_bpm: 0,
    work_j: 0,
    strokeLength_m: 0,
    speed_ms: 0,
    energy_total_kcal: 0,
  };
  return (
    <div
      data-testid="telemetry-panel"
      className="rounded border border-[var(--bg-highlight)] bg-[var(--bg)] p-3 text-sm text-[var(--text-primary)]"
    >
      <div className="grid grid-cols-3 gap-4">
        {/* Row 1 */}
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Elapsed</div>
          <div className="text-base font-semibold">{formatElapsed(d.elapsedTime_s)}</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Distance</div>
          <div className="text-base font-semibold">{d.distance_m ?? 0} m</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Calories</div>
          <div className="text-base font-semibold">{d.energy_total_kcal ?? 0} kcal</div>
        </div>
        {/* Row 2 */}
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Power</div>
          <div className="text-base font-semibold">{d.power_w ?? 0} W</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Avg Power</div>
          <div className="text-base font-semibold">{d.avgPower_w ?? 0} W</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Work</div>
          <div className="text-base font-semibold">{d.work_j ?? 0} J</div>
        </div>
        {/* Row 3 */}
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Strokes</div>
          <div className="text-base font-semibold">{d.strokeCount ?? 0}</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Stroke Rate</div>
          <div className="text-base font-semibold">{d.strokeRate_spm ?? 0} spm</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Stroke Length</div>
          <div className="text-base font-semibold">{d.strokeLength_m ?? 0} m</div>
        </div>
        {/* Row 4 */}
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Pace</div>
          <div className="text-base font-semibold">{formatPace(d.pace_s_500m)}</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Avg Pace</div>
          <div className="text-base font-semibold">{formatPace(d.avgPace_s_500m)}</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Speed</div>
          <div className="text-base font-semibold">{formatSpeed(d.speed_ms)}</div>
        </div>
      </div>
    </div>
  );
}

export default TelemetryPanel;
