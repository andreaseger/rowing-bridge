import React, { memo } from "react";

import { formatElapsedCompact, formatPaceSecondsPer500m } from "../utils/format";

import type { UnifiedTelemetry } from "@/features";

type Props = {
  data: UnifiedTelemetry | null;
  padding?: number; // Padding as a ratio (0-1), defaults to 0.1
  innerTicks?: number; // Number of inner ticks (100-10000), defaults to 1000. Values outside this range will be clamped.
};

const DEFAULT_SIZE = 260; // default svg viewport (px)
const OUTER_TICKS = 100;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg - 90) * (Math.PI / 180);
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

const circularDistanceGaugeComponent = ({ data, padding = 0.05, innerTicks = 1000 }: Props) => {
  // Validate innerTicks range
  const validatedInnerTicks = Math.max(100, Math.min(10000, innerTicks));

  const d = data ?? {
    timestampMs: Date.now(),
    strokeRateSpm: 0,
    strokeCount: 0,
    distanceMeters: 0,
    elapsedTimeSeconds: 0,
    paceSecondsPer500m: undefined,
    heartRateBpm: undefined,
  };

  // Use fixed dimensions for the viewBox, but scale via CSS
  const center = DEFAULT_SIZE / 2;
  const outerRadius = 120;
  const innerRadius = 105;
  const innerStrokeWidth = 12;
  const tickStrokeWidth = 3;
  const tickLength = 8;
  const fontSize = 18;
  const elapsedFontSize = 38;
  const distanceFontSize = 22;

  const distance = Math.max(0, Math.floor(d.distanceMeters ?? 0));
  const outerActive = distance % 100;
  const innerProgress = Math.min(1, (distance % validatedInnerTicks) / validatedInnerTicks);

  const hrOrPace =
    typeof d.heartRateBpm === "number" && d.heartRateBpm > 0
      ? `${d.heartRateBpm} bpm`
      : formatPaceSecondsPer500m(d.paceSecondsPer500m);

  const elapsed = formatElapsedCompact(d.elapsedTimeSeconds);

  const ticks = Array.from({ length: OUTER_TICKS }, (_, i) => i);

  // Inner ring as a single circle with stroke-dasharray for progress
  const circumference = 2 * Math.PI * innerRadius;
  const dash = `${circumference * innerProgress} ${circumference}`;

  return (
    <div
      className="flex items-center justify-center rounded border border-[var(--bg-highlight)] bg-[var(--bg)]"
      style={{
        padding: `${padding * 100}%`,
        width: "100%",
        height: "100%",
      }}
      aria-label="Circular Distance Gauge"
      data-testid="circular-gauge"
    >
      <svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${DEFAULT_SIZE} ${DEFAULT_SIZE}`}
        style={{ maxWidth: "100%", maxHeight: "100%" }}
      >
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
                stroke={active ? "var(--accent-1)" : "var(--bg-highlight)"}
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
          stroke="var(--text-secondary)"
          strokeOpacity={0.2}
          strokeWidth={innerStrokeWidth}
        />
        <circle
          cx={center}
          cy={center}
          r={innerRadius}
          fill="none"
          stroke="var(--accent-3)"
          strokeOpacity={0.7}
          strokeWidth={innerStrokeWidth}
          strokeDasharray={dash}
          strokeLinecap="butt"
          transform={`rotate(90 ${center} ${center})`}
        />

        {/* Center metrics */}
        <text
          x={center}
          y={center - 30}
          textAnchor="middle"
          fill="var(--accent-2)"
          fontSize={fontSize}
        >
          {hrOrPace}
        </text>
        <text
          x={center}
          y={center + 10}
          textAnchor="middle"
          fill="var(--text-primary)"
          fontSize={elapsedFontSize}
          fontWeight={700}
        >
          {elapsed}
        </text>
        <text
          x={center}
          y={center + 48}
          textAnchor="middle"
          fill="var(--accent-1)"
          fontSize={distanceFontSize}
          fontWeight={600}
        >
          {distance}m
        </text>
      </svg>
    </div>
  );
};

export default memo(circularDistanceGaugeComponent);
