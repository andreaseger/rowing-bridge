import React from "react";

import type { UnifiedTelemetry } from "../common";
import { formatElapsedCompact, formatPaceSecondsPer500m } from "../common";

type Props = { data: UnifiedTelemetry | null };

const SIZE = 260; // svg viewport (px)
const CENTER = SIZE / 2;
const OUTER_RADIUS = 120;
const INNER_RADIUS = 105;
const OUTER_TICKS = 100;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg - 90) * (Math.PI / 180);
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

export default function CircularDistanceGauge({ data }: Props) {
  const d = data ?? {
    timestamp_ms: Date.now(),
    strokeRate_spm: 0,
    strokeCount: 0,
    distance_m: 0,
    elapsedTime_s: 0,
    pace_s_500m: undefined,
    heartRate_bpm: undefined,
  };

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
  const circumference = 2 * Math.PI * INNER_RADIUS;
  const dash = `${circumference * innerProgress} ${circumference}`;

  return (
    <div
      className="flex items-center justify-center"
      aria-label="Circular Distance Gauge"
      data-testid="circular-gauge"
    >
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
        {/* Outer track background (subtle) */}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={OUTER_RADIUS}
          fill="none"
          stroke="var(--panel-border)"
          strokeOpacity={0.15}
          strokeWidth={16}
        />

        {/* Outer ticks (100) */}
        <g>
          {ticks.map((i) => {
            const angle = (i / OUTER_TICKS) * 360 + 180; // start at bottom
            const p1 = polarToCartesian(CENTER, CENTER, OUTER_RADIUS - 8, angle);
            const p2 = polarToCartesian(CENTER, CENTER, OUTER_RADIUS + 8, angle);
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
                strokeWidth={3}
                data-testid="outer-tick"
                data-active={active}
              />
            );
          })}
        </g>

        {/* Inner 1000m ring (faint) */}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={INNER_RADIUS}
          fill="none"
          stroke="#64748b"
          strokeOpacity={0.2}
          strokeWidth={12}
        />
        <circle
          cx={CENTER}
          cy={CENTER}
          r={INNER_RADIUS}
          fill="none"
          stroke="#94a3b8"
          strokeOpacity={0.7}
          strokeWidth={12}
          strokeDasharray={dash}
          strokeLinecap="round"
          transform={`rotate(90 ${CENTER} ${CENTER})`}
        />

        {/* Center metrics */}
        <text x={CENTER} y={CENTER - 30} textAnchor="middle" fill="var(--text-muted)" fontSize="18">
          {hrOrPace}
        </text>
        <text
          x={CENTER}
          y={CENTER + 10}
          textAnchor="middle"
          fill="white"
          fontSize="38"
          fontWeight={700}
        >
          {elapsed}
        </text>
        <text
          x={CENTER}
          y={CENTER + 48}
          textAnchor="middle"
          fill="white"
          fontSize="22"
          fontWeight={600}
        >
          {distance}m
        </text>
      </svg>
    </div>
  );
}
