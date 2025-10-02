import React, { useMemo, memo } from "react";
import {
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

export type ForceCurveSample = { position: number; force: number };
export type ForceCurveStroke = {
  samples: ForceCurveSample[];
};

interface ForceCurveRechartsProps {
  stroke: ForceCurveStroke | null;
  previousStroke?: ForceCurveStroke | null;
}

/**
 * Optimized comparison function for ForceCurveRecharts props
 */
function arePropsEqual(
  prevProps: ForceCurveRechartsProps,
  nextProps: ForceCurveRechartsProps,
): boolean {
  // Quick reference equality check first
  if (prevProps === nextProps) return true;

  // Check if stroke objects are the same reference or have same content
  if (prevProps.stroke !== nextProps.stroke) {
    if (!prevProps.stroke || !nextProps.stroke) return false;
    if (prevProps.stroke.samples.length !== nextProps.stroke.samples.length) return false;

    // Check if samples are the same
    for (let i = 0; i < prevProps.stroke.samples.length; i++) {
      if (
        prevProps.stroke.samples[i]!.position !== nextProps.stroke.samples[i]!.position ||
        prevProps.stroke.samples[i]!.force !== nextProps.stroke.samples[i]!.force
      ) {
        return false;
      }
    }
  }

  // Check previous stroke
  if (prevProps.previousStroke !== nextProps.previousStroke) {
    if (!prevProps.previousStroke || !nextProps.previousStroke) return false;
    if (prevProps.previousStroke.samples.length !== nextProps.previousStroke.samples.length)
      return false;

    for (let i = 0; i < prevProps.previousStroke.samples.length; i++) {
      if (
        prevProps.previousStroke.samples[i]!.position !==
          nextProps.previousStroke.samples[i]!.position ||
        prevProps.previousStroke.samples[i]!.force !== nextProps.previousStroke.samples[i]!.force
      ) {
        return false;
      }
    }
  }

  return true;
}

/**
 * ForceCurve component using Recharts library
 * Displays current stroke as a line and previous stroke as a faded area
 * Optimized to only re-render when force curve data actually changes
 */
const ForceCurveRechartsComponent = memo(function ForceCurveRecharts({
  stroke,
  previousStroke,
}: ForceCurveRechartsProps) {
  // Transform data for Recharts format
  // Merge current and previous stroke data by position
  const chartData = useMemo(() => {
    const maxPosition = 21; // Up to 21 samples per stroke (position 0-20)
    const data: Array<{
      position: number;
      current?: number;
      previous?: number;
    }> = [];

    // Create a map for all positions with padding up to position 20
    const positionMap = new Map<number, { current?: number; previous?: number }>();

    // Add previous stroke data
    if (previousStroke?.samples) {
      for (const sample of previousStroke.samples) {
        if (!positionMap.has(sample.position)) {
          positionMap.set(sample.position, {});
        }
        positionMap.get(sample.position)!.previous = sample.force;
      }
    }

    // Add current stroke data
    if (stroke?.samples) {
      for (const sample of stroke.samples) {
        if (!positionMap.has(sample.position)) {
          positionMap.set(sample.position, {});
        }
        positionMap.get(sample.position)!.current = sample.force;
      }
    }

    // Add padding zeros up to position 20 for both current and previous strokes
    for (let position = 0; position < maxPosition; position++) {
      if (!positionMap.has(position)) {
        positionMap.set(position, { current: 0, previous: 0 });
      } else {
        const values = positionMap.get(position)!;
        if (values.current === undefined) values.current = 0;
        if (values.previous === undefined) values.previous = 0;
      }
    }

    // Convert map to sorted array (now includes all positions 0-20)
    for (let position = 0; position < maxPosition; position++) {
      const values = positionMap.get(position)!;
      data.push({
        position,
        current: values.current,
        previous: values.previous,
      });
    }

    // Add closing point at the end with force = 0 for both curves
    if (data.length > 0) {
      const lastPosition = data[data.length - 1]!.position;
      const hasCurrentData = stroke?.samples && stroke.samples.length > 0;
      const hasPreviousData = previousStroke?.samples && previousStroke.samples.length > 0;

      data.push({
        position: Math.min(lastPosition + 1, maxPosition),
        current: hasCurrentData ? 0 : undefined,
        previous: hasPreviousData ? 0 : undefined,
      });
    }

    return data;
  }, [stroke, previousStroke]);

  const hasData =
    (stroke?.samples && stroke.samples.length > 0) ||
    (previousStroke?.samples && previousStroke.samples.length > 0);

  return (
    <div
      data-testid="force-curve-recharts"
      className="min-h-[220px] rounded border border-[var(--panel-border)] bg-[var(--panel-bg)] p-2"
    >
      <div className="mb-1 text-xs text-[var(--text-muted)]">Force Curve</div>
      {!hasData ? (
        <div className="flex h-[180px] items-center justify-center text-xs text-[var(--text-muted)]">
          No strokes yet
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={180}>
          <ComposedChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--text-muted)" opacity={0.2} />
            <XAxis
              dataKey="position"
              label={{
                value: "Position",
                position: "insideBottom",
                offset: -5,
                style: { fontSize: 12, fill: "var(--text-muted)" },
              }}
              tick={{ fontSize: 12, fill: "var(--text-muted)" }}
              domain={[0, 20]}
            />
            <YAxis
              label={{
                value: "Force",
                angle: -90,
                position: "insideLeft",
                style: { fontSize: 12, fill: "var(--text-muted)" },
              }}
              tick={{ fontSize: 12, fill: "var(--text-muted)" }}
              domain={[0, 45]}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "var(--panel-bg)",
                border: "1px solid var(--panel-border)",
                borderRadius: "4px",
                fontSize: "12px",
              }}
              labelStyle={{ color: "var(--text-primary)" }}
              itemStyle={{ color: "var(--text-primary)" }}
            />

            {/* Previous stroke as faded area */}
            {previousStroke && (
              <Area
                type="monotone"
                dataKey="previous"
                name="Previous"
                stroke="var(--text-muted)"
                strokeWidth={1}
                fill="var(--text-muted)"
                fillOpacity={0.2}
                strokeOpacity={0.4}
                isAnimationActive={false}
              />
            )}

            {/* Current stroke as line */}
            {stroke && (
              <Line
                type="monotone"
                dataKey="current"
                name="Current"
                stroke="var(--accent)"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
                // activeDot={false}
                animationDuration={500}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}, arePropsEqual);

// Export the memoized component as the main export
export { ForceCurveRechartsComponent as ForceCurveRecharts };

// Keep the default export for backwards compatibility
export default ForceCurveRechartsComponent;
