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

export function TelemetryPanel({ data }: { data: UnifiedTelemetry | null }) {
  return (
    <div
      data-testid="telemetry-panel"
      className="h-48 overflow-auto rounded bg-white p-3 text-sm text-gray-900"
    >
      {data ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <div>
            <div className="text-xs text-gray-500">Source</div>
            <div className="text-base font-semibold uppercase">{data.source ?? "-"}</div>
          </div>
          <div>
            <div className="text-xs text-gray-500">Stroke Rate</div>
            <div className="text-base font-semibold">{data.strokeRate_spm ?? 0} spm</div>
          </div>
          <div>
            <div className="text-xs text-gray-500">Power</div>
            <div className="text-base font-semibold">{data.power_w ?? 0} W</div>
          </div>
          <div>
            <div className="text-xs text-gray-500">Pace</div>
            <div className="text-base font-semibold">{formatPace(data.pace_s_500m)}</div>
          </div>
          <div>
            <div className="text-xs text-gray-500">Distance</div>
            <div className="text-base font-semibold">{data.distance_m ?? 0} m</div>
          </div>
          <div>
            <div className="text-xs text-gray-500">Strokes</div>
            <div className="text-base font-semibold">{data.strokeCount ?? 0}</div>
          </div>
          <div>
            <div className="text-xs text-gray-500">Avg Power</div>
            <div className="text-base font-semibold">{data.avgPower_w ?? 0} W</div>
          </div>
          <div>
            <div className="text-xs text-gray-500">Elapsed</div>
            <div className="text-base font-semibold">{data.elapsedTime_s ?? 0} s</div>
          </div>
          <div>
            <div className="text-xs text-gray-500">HR</div>
            <div className="text-base font-semibold">{data.heartRate_bpm ?? 0} bpm</div>
          </div>
        </div>
      ) : (
        <div className="text-gray-500">No telemetry yet</div>
      )}
    </div>
  );
}

export default TelemetryPanel;
