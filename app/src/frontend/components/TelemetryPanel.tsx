import React from "react";

import type { UnifiedTelemetry } from "../common";

function formatPace(sec?: number): string {
  if (!sec || sec <= 0) return "-";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60)
    .toString()
    .padStart(2, "0");
  return `${m}:${s}/500m`;
}

function formatElapsed(sec?: number): string {
  if (!sec || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60)
    .toString()
    .padStart(2, "0");
  return `${m}:${s}`;
}

export function TelemetryPanel({ data }: { data: UnifiedTelemetry | null }) {
  const d = data ?? {
    timestamp_ms: Date.now(),
    strokeRate_spm: 0,
    strokeCount: 0,
    power_w: 0,
    avgPower_w: 0,
    pace_s_500m: undefined,
    distance_m: 0,
    elapsedTime_s: 0,
    heartRate_bpm: 0,
  };
  return (
    <div
      data-testid="telemetry-panel"
      className="rounded border border-[var(--panel-border)] bg-[var(--panel-bg)] p-3 text-sm text-[var(--text-primary)]"
    >
      <div className="grid grid-cols-3 gap-4">
        {/* Row 1 */}
        <div>
          <div className="text-xs text-[var(--text-muted)]">Elapsed</div>
          <div className="text-base font-semibold">{formatElapsed(d.elapsedTime_s)}</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-muted)]">Distance</div>
          <div className="text-base font-semibold">{d.distance_m ?? 0} m</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-muted)]">Pace</div>
          <div className="text-base font-semibold">{formatPace(d.pace_s_500m)}</div>
        </div>
        {/* Row 2 */}
        <div>
          <div className="text-xs text-[var(--text-muted)]">Power</div>
          <div className="text-base font-semibold">{d.power_w ?? 0} W</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-muted)]">Avg Power</div>
          <div className="text-base font-semibold">{d.avgPower_w ?? 0} W</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-muted)]">Work</div>
          <div className="text-base font-semibold">{d.work_j ?? 0} J</div>
        </div>
        {/* Row 3 */}
        <div>
          <div className="text-xs text-[var(--text-muted)]">Strokes</div>
          <div className="text-base font-semibold">{d.strokeCount ?? 0}</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-muted)]">Stroke Rate</div>
          <div className="text-base font-semibold">{d.strokeRate_spm ?? 0} spm</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-muted)]">Stroke Length</div>
          <div className="text-base font-semibold">{d.strokeLength_m ?? 0} m</div>
        </div>
        {/* Row 4 */}
        <div>
          <div className="text-xs text-[var(--text-muted)]">Speed</div>
          <div className="text-base font-semibold">{d.speed_ms ?? 0} m/s</div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-muted)]">Calories</div>
          <div className="text-base font-semibold">
            {d.calories_kcal ?? d.energy_total_kcal ?? 0} kcal
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-muted)]">HR</div>
          <div className="text-base font-semibold">{d.heartRate_bpm ?? 0} bpm</div>
        </div>
      </div>
    </div>
  );
}

export default TelemetryPanel;
