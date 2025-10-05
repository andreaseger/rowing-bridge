import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, XAxis, YAxis } from "recharts";

import { formatElapsedCompact } from "../utils/format";

import type { Telemetry } from "@/features/common";

// Numeric keys of Telemetry (including optional numeric fields)
type NumericKeys<T> = {
  [K in keyof T]: T[K] extends number | undefined ? K : never;
}[keyof T];

// Property we allow plotting (exclude X-related fields)
export type NumericTelemetryKey = Exclude<
  NumericKeys<Telemetry>,
  "timestampMs" | "elapsedTimeSeconds"
>;

type Point = {
  x: number; // seconds since start (from elapsedTimeSeconds or fallback)
  y: number | null; // chosen property or null if missing
};

type PropertyConfig = {
  key: NumericTelemetryKey;
  label?: string;
  baselineDomain?: [number, number];
};

const telemetryPropertyConfigs: PropertyConfig[] = [
  { key: "strokeRateSpm", label: "Stroke Rate (spm)" },
  { key: "paceSecondsPer500m", label: "Pace (s/500m)" },
  { key: "avgPaceSecondsPer500m", label: "Avg Pace (s/500m)" },
  { key: "powerWatts", label: "Power (W)" },
  { key: "avgPowerWatts", label: "Avg Power (W)" },
  { key: "workJoules", label: "Work (J)" },
  { key: "forceNewtons", label: "Force (N)", baselineDomain: [0, 400] },
  { key: "energyPerHourKcal", label: "Energy (kcal/h)" },
  { key: "energyPerMinuteKcal", label: "Energy (kcal/min)" },
  { key: "strokeLengthMeters", label: "Stroke Length (m)", baselineDomain: [0, 2] },
];

// const allNumericTelemetryKeys: NumericTelemetryKey[] = telemetryPropertyConfigs.map((c) => c.key);

const getConfig = (key: NumericTelemetryKey): PropertyConfig | undefined =>
  telemetryPropertyConfigs.find((config) => config.key === key);

export type TelemetryChartProps = {
  data: Telemetry[];
  height?: number;
  showGrid?: boolean;
  smooth?: boolean;
  yPaddingRatio?: number;
  className?: string;
  strokeWidth?: number;
  smoothingType?: "monotone" | "natural" | "basis";
  initialProperty?: NumericTelemetryKey;
};

export function TelemetryChart({
  data,
  height = 260,
  showGrid = true,
  smooth = true,
  yPaddingRatio = 0.1,
  className = "min-h-[220px] rounded border border-[var(--bg-highlight)] bg-[var(--bg)] p-2",
  strokeWidth = 2,
  smoothingType = "basis",
  initialProperty = "powerWatts",
}: TelemetryChartProps) {
  // const availableConfigs = useMemo(() => {
  //   if (!data || data.length === 0) {
  //     return telemetryPropertyConfigs;
  //   }
  //   const present = new Set<NumericTelemetryKey>();
  //   data.forEach((entry) => {
  //     for (const config of telemetryPropertyConfigs) {
  //       const value = entry[config.key];
  //       if (typeof value === "number" && !Number.isNaN(value)) {
  //         present.add(config.key);
  //       }
  //     }
  //   });
  //   const filtered = telemetryPropertyConfigs.filter((config) => present.has(config.key));
  //   return filtered.length > 0 ? filtered : telemetryPropertyConfigs;
  // }, [data]);

  const [selectedProperty, setSelectedProperty] = useState<NumericTelemetryKey>(() => {
    const keys = telemetryPropertyConfigs.map((config) => config.key);
    return (keys[0] ?? "powerWatts") as NumericTelemetryKey;
  });

  const baselineDomain = useMemo<[number, number] | null>(() => {
    const config =
      telemetryPropertyConfigs.find((item) => item.key === selectedProperty) ??
      getConfig(selectedProperty);
    return config?.baselineDomain ?? null;
  }, [selectedProperty]);

  useEffect(() => {
    const keys = telemetryPropertyConfigs.map((config) => config.key);
    if (!keys.includes(selectedProperty)) {
      setSelectedProperty(keys[0] ?? initialProperty);
    }
  }, [selectedProperty, initialProperty]);

  const paddedBaselineDomain = useMemo<[number, number] | null>(() => {
    if (!baselineDomain) {
      return null;
    }
    const [baseMin, baseMax] = baselineDomain;
    const range = baseMax - baseMin;
    const pad =
      range === 0 ? Math.max(1, Math.abs(baseMax) || 1) * yPaddingRatio : range * yPaddingRatio;
    const adjustedMin = Math.max(0, baseMin - pad);
    const adjustedMax = baseMax + pad;
    return [adjustedMin, adjustedMax];
  }, [baselineDomain, yPaddingRatio]);

  useEffect(() => {
    rawExtentsRef.current = null;
    if (paddedBaselineDomain) {
      setYDomain(paddedBaselineDomain);
    } else {
      setYDomain(null);
    }
  }, [selectedProperty, paddedBaselineDomain]);

  const handlePropertyChange = useCallback((event: React.ChangeEvent<HTMLSelectElement>) => {
    const next = event.target.value as NumericTelemetryKey;
    setSelectedProperty(next);
  }, []);
  // Determine if we need to fallback to timestampMs for X
  const fallbackBaseTimestamp = useMemo(() => {
    const hasElapsed = data.some((d) => typeof d.elapsedTimeSeconds === "number");
    if (hasElapsed) return null;
    // fallback base: first timestamp in the array (sorted asc per your note)
    return data.length > 0 ? data[0]!.timestampMs : null;
  }, [data]);

  // Shape data for Recharts: x from elapsedTimeSeconds (preferred) or fallback from timestampMs
  const shaped: Point[] = useMemo(() => {
    if (!data || data.length === 0) return [];
    // Deduplicate by x and y so each point is unique in the shaped array.
    const lastVals = { x: null as number | null, y: null as number | null };
    const out: Point[] = [];
    for (const d of data) {
      let xSec: number | null = null;
      if (typeof d.elapsedTimeSeconds === "number") {
        xSec = d.elapsedTimeSeconds;
      } else if (fallbackBaseTimestamp != null) {
        xSec = (d.timestampMs - fallbackBaseTimestamp) / 1000;
      }
      const propValue = d[selectedProperty!] as number | undefined;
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
  }, [data, selectedProperty, fallbackBaseTimestamp]);

  // Expand-only Y domain management
  const rawExtentsRef = useRef<{ min: number; max: number } | null>(null);
  const [yDomain, setYDomain] = useState<[number, number] | null>(null);

  const recomputeDomain = useCallback(
    (minVal: number, maxVal: number) => {
      if (baselineDomain) {
        const effectiveMin = Math.min(minVal, baselineDomain[0]);
        const effectiveMax = Math.max(maxVal, baselineDomain[1]);
        const range = effectiveMax - effectiveMin;
        const pad =
          range === 0
            ? Math.max(1, Math.abs(effectiveMax) || 1) * yPaddingRatio
            : range * yPaddingRatio;
        const adjustedMin = Math.max(0, effectiveMin - pad);
        const adjustedMax = effectiveMax + pad;
        setYDomain([adjustedMin, adjustedMax]);
      } else {
        const range = maxVal - minVal;
        const pad =
          range === 0 ? Math.max(1, Math.abs(maxVal) || 1) * yPaddingRatio : range * yPaddingRatio;
        //setYDomain([Math.max(0, minVal - pad), maxVal + pad]);
        setYDomain([0, maxVal + pad]);
      }
    },
    [baselineDomain, yPaddingRatio],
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
      rawExtentsRef.current = null;
      if (paddedBaselineDomain) {
        setYDomain(paddedBaselineDomain);
      } else {
        setYDomain(null);
      }
      return;
    }

    const ref = rawExtentsRef.current;
    if (!ref) {
      rawExtentsRef.current = { min: currMin, max: currMax };
      recomputeDomain(currMin, currMax);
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
      recomputeDomain(ref.min, ref.max);
    }
  }, [shaped, recomputeDomain, yDomain, paddedBaselineDomain]);

  const formatXTick = useCallback((value: number) => formatElapsedCompact(value), []);
  const formatYTick = useCallback((value: number) => `${value.toFixed(1)}`, []);

  const xDomain: [number, number] | ["dataMin", "dataMax"] =
    shaped.length > 0 ? ["dataMin", "dataMax"] : [0, 1];

  const safeYDomain: [number, number] = yDomain ?? [0, 1];

  const axisStroke = "var(--text-secondary)";
  const tickFill = "var(--text-primary)";

  return (
    <div
      className={className}
      style={{ width: "100%", height: `${height}px` }}
      role="img"
      aria-label={`Telemetry chart for ${String(selectedProperty)} vs elapsed time`}
    >
      <div className="mb-1 flex items-center justify-between text-xs text-[var(--text-primary)]">
        <span>
          Telemetry chart for <span className="capitalize">{String(selectedProperty)}</span> vs
          elapsed time
        </span>
        <label className="flex items-center gap-1 text-[var(--text-secondary)]">
          <span>Select property:</span>
          <select
            value={selectedProperty}
            onChange={handlePropertyChange}
            className="rounded border border-[var(--bg-highlight)] bg-[var(--bg)] px-2 py-1 text-xs text-[var(--text-primary)]"
          >
            {telemetryPropertyConfigs.map((config) => (
              <option key={config.key} value={config.key}>
                {config.label ?? config.key}
              </option>
            ))}
          </select>
        </label>
      </div>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={shaped} margin={{ top: 8, right: 12, bottom: 16, left: 12 }}>
          {showGrid && <CartesianGrid strokeDasharray="3 3" stroke={axisStroke} opacity={0.2} />}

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
            dot={{ stroke: "var(--accent-2)", strokeWidth: 1, r: 1 }}
            stroke={"var(--accent-1)"}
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
