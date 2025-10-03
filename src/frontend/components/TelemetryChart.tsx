import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, XAxis, YAxis } from "recharts";

import type { Telemetry } from "@/features/common";

// Numeric keys of Telemetry (including optional numeric fields)
type NumericKeys<T> = {
  [K in keyof T]: T[K] extends number | undefined ? K : never;
}[keyof T];

// Property we allow plotting (exclude X-related fields)
export type NumericTelemetryKey = Exclude<NumericKeys<Telemetry>, "timestamp_ms" | "elapsedTime_s">;

type Point = {
  x: number; // seconds since start (from elapsedTime_s or fallback)
  y: number | null; // chosen property or null if missing
};

export type TelemetryChartProps = {
  data: Telemetry[];
  property: NumericTelemetryKey;
  height?: number;
  showGrid?: boolean;
  smooth?: boolean;
  yPaddingRatio?: number;
  className?: string;
  strokeWidth?: number;
  gridStrokeDasharray?: string;
  smoothingType?: "monotone" | "natural" | "basis";
};

function formatSecToMMSS(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  const ss = s < 10 ? `0${s}` : `${s}`;
  return `${m}:${ss}`;
}

export function TelemetryChart({
  data,
  property,
  height = 260,
  showGrid = true,
  smooth = true,
  yPaddingRatio = 0.1,
  className = "min-h-[220px] rounded border border-[var(--panel-border)] bg-[var(--panel-bg)] p-2",
  strokeWidth = 2,
  gridStrokeDasharray = "3 3",
  smoothingType = "basis",
}: TelemetryChartProps) {
  // Determine if we need to fallback to timestamp_ms for X
  const fallbackBaseTimestamp = useMemo(() => {
    const hasElapsed = data.some((d) => typeof d.elapsedTime_s === "number");
    if (hasElapsed) return null;
    // fallback base: first timestamp in the array (sorted asc per your note)
    return data.length > 0 ? data[0]!.timestamp_ms : null;
  }, [data]);

  // Shape data for Recharts: x from elapsedTime_s (preferred) or fallback from timestamp_ms
  const shaped: Point[] = useMemo(() => {
    if (!data || data.length === 0) return [];
    // Deduplicate by x and y so each point is unique in the shaped array.
    const lastVals = { x: null as number | null, y: null as number | null };
    const out: Point[] = [];
    for (const d of data) {
      let xSec: number | null = null;
      if (typeof d.elapsedTime_s === "number") {
        xSec = d.elapsedTime_s;
      } else if (fallbackBaseTimestamp != null) {
        xSec = (d.timestamp_ms - fallbackBaseTimestamp) / 1000;
      }
      const propValue = d[property!] as number | undefined;
      const yVal = propValue == null || Number.isNaN(propValue) ? null : propValue;
      const x = xSec ?? 0;
      const y = yVal;
      if (yVal !== lastVals.y && yVal !== null && yVal !== 0 && x !== lastVals.x) {
        lastVals.x = x;
        lastVals.y = yVal;
        out.push({ x, y });
      }
    }
    return out;
  }, [data, property, fallbackBaseTimestamp]);

  // Expand-only Y domain management
  const rawExtentsRef = useRef<{ min: number; max: number } | null>(null);
  const [yDomain, setYDomain] = useState<[number, number] | null>(null);

  const recomputeDomain = useCallback(
    (maxVal: number) => {
      const range = maxVal;
      let pad: number;
      if (range === 0) {
        const base = Math.max(1, Math.abs(maxVal) || 1);
        pad = base * yPaddingRatio;
      } else {
        pad = range * yPaddingRatio;
      }
      // const lo = minVal - pad;
      const lo = 0;
      const hi = maxVal + pad;
      setYDomain([lo, hi]);
    },
    [yPaddingRatio],
  );

  useEffect(() => {
    let currMin = Number.POSITIVE_INFINITY;
    let currMax = Number.NEGATIVE_INFINITY;
    for (const p of shaped) {
      if (p.y == null) continue;
      if (p.y < currMin) currMin = p.y;
      if (p.y > currMax) currMax = p.y;
    }
    if (currMin === Number.POSITIVE_INFINITY || currMax === Number.NEGATIVE_INFINITY) {
      return;
    }

    const ref = rawExtentsRef.current;
    if (!ref) {
      rawExtentsRef.current = { min: currMin, max: currMax };
      recomputeDomain(currMax);
      return;
    }

    let changed = false;
    if (currMin < ref.min) {
      ref.min = currMin;
      changed = true;
    }
    if (currMax > ref.max) {
      ref.max = currMax;
      changed = true;
    }
    if (changed || yDomain == null) {
      recomputeDomain(ref.max);
    }
  }, [shaped, recomputeDomain, yDomain]);

  const formatXTick = useCallback((value: number) => formatSecToMMSS(value), []);
  const formatYTick = useCallback((value: number) => `${value}`, []);

  const xDomain: [number, number] | ["dataMin", "dataMax"] =
    shaped.length > 0 ? ["dataMin", "dataMax"] : [0, 1];

  const safeYDomain: [number, number] = yDomain ?? [0, 1];

  const axisStroke = "var(--panel-border)";
  const tickFill = "var(--text-muted)";

  return (
    <div
      className={className}
      style={{ width: "100%", height: `${height}px` }}
      role="img"
      aria-label={`Telemetry chart for ${String(property)} vs elapsed time`}
    >
      <div className="mb-1 text-xs text-[var(--text-muted)]">{`Telemetry chart for ${String(property)} vs elapsed time`}</div>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={shaped} margin={{ top: 8, right: 12, bottom: 16, left: 12 }}>
          {showGrid && (
            <CartesianGrid
              stroke={axisStroke}
              strokeDasharray={gridStrokeDasharray}
              vertical
              horizontal
            />
          )}

          <XAxis
            dataKey="x"
            type="number"
            domain={xDomain}
            tickFormatter={formatXTick}
            tick={{ fill: tickFill, fontSize: 12 }}
            axisLine={{ stroke: axisStroke }}
            tickLine={{ stroke: axisStroke }}
            minTickGap={24}
          />

          <YAxis
            domain={safeYDomain}
            tickFormatter={formatYTick}
            tick={{ fill: tickFill, fontSize: 12 }}
            axisLine={{ stroke: axisStroke }}
            tickLine={{ stroke: axisStroke }}
            width={40}
          />

          <Line
            type={smooth ? smoothingType : "linear"}
            dataKey="y"
            isAnimationActive={false}
            dot={{ stroke: "var(--accent-2)", strokeWidth: 1 }}
            stroke={"var(--accent)"}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            connectNulls
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
