import React from "react";

import type { UnifiedTelemetry } from "../../features/common";
import { formatElapsedCompact, formatPaceSecondsPer500m } from "../utils/format";

type Props = {
  data: UnifiedTelemetry | null;
  size?: number; // Optional size prop, defaults to 260
};

const DEFAULT_SIZE = 260; // default svg viewport (px)
const OUTER_TICKS = 100;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg - 90) * (Math.PI / 180);
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

export default function CircularDistanceGauge({ data, size = DEFAULT_SIZE }: Props) {
  const d = data ?? {
    timestamp_ms: Date.now(),
    strokeRate_spm: 0,
    strokeCount: 0,
    distance_m: 0,
    elapsedTime_s: 0,
    pace_s_500m: undefined,
    heartRate_bpm: undefined,
  };

  // Calculate proportional dimensions based on size
  const center = size / 2;
  const outerRadius = (size / DEFAULT_SIZE) * 120;
  const innerRadius = (size / DEFAULT_SIZE) * 105;
  const strokeWidth = (size / DEFAULT_SIZE) * 16;
  const innerStrokeWidth = (size / DEFAULT_SIZE) * 12;
  const tickStrokeWidth = (size / DEFAULT_SIZE) * 3;
  const tickLength = (size / DEFAULT_SIZE) * 8;
  const fontSize = (size / DEFAULT_SIZE) * 18;
  const elapsedFontSize = (size / DEFAULT_SIZE) * 38;
  const distanceFontSize = (size / DEFAULT_SIZE) * 22;

  const distance = Math.max(0, Math.floor(d.distance_m ?? 0));
  const outerActive = distance % 100;
  const innerProgress = Math.min(1, (distance % 1000) / 1000);

  const hrOrPace =
    typeof d.heartRate_bpm === "number" && d.heartRate_bpm > 0
      ? `${d.heartRate_bpm} bpm`
      : formatPaceSecondsPer500m(d.pace_s_500m);

  const elapsed = formatElapsedCompact(d.elapsedTime_s);

  const ticks = Array.from({ length: OUTER_TICKS }, (_, i) => i);

  // Inner ring as a single circle with stroke-dasharray for progress
  const circumference = 2 * Math.PI * innerRadius;
  const dash = `${circumference * innerProgress} ${circumference}`;

  return (
    <div
      className="flex items-center justify-center"
      aria-label="Circular Distance Gauge"
      data-testid="circular-gauge"
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {/* Outer track background (subtle) */}
        <circle
          cx={center}
          cy={center}
          r={outerRadius}
          fill="none"
          stroke="var(--panel-border)"
          strokeOpacity={0.15}
          strokeWidth={strokeWidth}
        />

        {/* Outer ticks (100) */}
        <g>
          {ticks.map((i) => {
            const angle = (i / OUTER_TICKS) * 360 + 180; // start at bottom
            const p1 = polarToCartesian(center, center, outerRadius - tickLength, angle);
            const p2 = polarToCartesian(center, center, outerRadius + tickLength, angle);
            const active = i < outerActive;
            return (
              <line
                key={i}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={active ? "#7dd3fc" : "#1f2937"}
                strokeOpacity={active ? 0.95 : 0.35}
                strokeWidth={tickStrokeWidth}
                data-testid="outer-tick"
                data-active={active}
              />
            );
          })}
        </g>

        {/* Inner 1000m ring (faint) */}
        <circle
          cx={center}
          cy={center}
          r={innerRadius}
          fill="none"
          stroke="#64748b"
          strokeOpacity={0.2}
          strokeWidth={innerStrokeWidth}
        />
        <circle
          cx={center}
          cy={center}
          r={innerRadius}
          fill="none"
          stroke="#94a3b8"
          strokeOpacity={0.7}
          strokeWidth={innerStrokeWidth}
          strokeDasharray={dash}
          strokeLinecap="round"
          transform={`rotate(90 ${center} ${center})`}
        />

        {/* Center metrics */}
        <text
          x={center}
          y={center - (size / DEFAULT_SIZE) * 30}
          textAnchor="middle"
          fill="var(--text-muted)"
          fontSize={fontSize}
        >
          {hrOrPace}
        </text>
        <text
          x={center}
          y={center + (size / DEFAULT_SIZE) * 10}
          textAnchor="middle"
          fill="white"
          fontSize={elapsedFontSize}
          fontWeight={700}
        >
          {elapsed}
        </text>
        <text
          x={center}
          y={center + (size / DEFAULT_SIZE) * 48}
          textAnchor="middle"
          fill="white"
          fontSize={distanceFontSize}
          fontWeight={600}
        >
          {distance}m
        </text>
      </svg>
    </div>
  );
}
