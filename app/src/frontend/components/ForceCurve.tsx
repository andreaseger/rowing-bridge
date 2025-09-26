import React from "react";

export type ForceCurveSample = { position: number; force: number };
export type ForceCurveStroke = {
  samples: ForceCurveSample[];
};

export function ForceCurve({ stroke }: { stroke: ForceCurveStroke | null }) {
  // Simple SVG polyline rendering of force vs position
  const width = 600;
  const height = 200;
  const padding = 12;

  const points = (() => {
    const s = stroke?.samples ?? [];
    if (s.length === 0) return "";
    const maxPos = Math.max(...s.map((p) => p.position), 1);
    const maxForce = Math.max(...s.map((p) => p.force), 1);
    return s
      .map((p) => {
        const x = padding + (p.position / maxPos) * (width - padding * 2);
        const y = height - padding - (p.force / maxForce) * (height - padding * 2);
        return `${x},${y}`;
      })
      .join(" ");
  })();

  return (
    <div
      data-testid="force-curve"
      className="rounded border border-[var(--panel-border)] bg-[var(--panel-bg)] p-2"
    >
      <div className="mb-1 text-xs text-[var(--text-muted)]">Force Curve</div>
      <svg width={width} height={height} className="block h-auto max-w-full">
        <rect x={0} y={0} width={width} height={height} fill="transparent" />
        {points ? (
          <polyline fill="none" stroke="var(--accent)" strokeWidth={2} points={points} />
        ) : (
          <text x={padding} y={height / 2} fill="var(--text-muted)" fontSize="12">
            No strokes yet
          </text>
        )}
      </svg>
    </div>
  );
}

export default ForceCurve;
