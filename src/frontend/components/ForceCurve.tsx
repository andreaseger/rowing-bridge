import React from "react";

export type ForceCurveSample = { position: number; force: number };
export type ForceCurveStroke = {
  samples: ForceCurveSample[];
};

export function ForceCurve({
  stroke,
  currentForce,
}: {
  stroke: ForceCurveStroke | null;
  currentForce?: number;
}) {
  // Responsive SVG rendering of force vs position
  // Use viewBox for scalable coordinates that work with responsive containers
  const width = 600;
  const height = 200;
  const viewBoxWidth = width;
  const viewBoxHeight = height;
  const padLeft = 48;
  const padRight = 12;
  const padTop = 12;
  const padBottom = 12;
  const plotWidth = viewBoxWidth - padLeft - padRight;
  const plotHeight = viewBoxHeight - padTop - padBottom;

  const points = (() => {
    const s = stroke?.samples ?? [];
    if (s.length === 0) return "";

    // Fixed dimensions: 21 units wide (0-20) for sample positions, 36 units high (0-35) for force values
    const fixedWidth = 21; // Up to 21 samples per stroke (position 0-20)
    const fixedHeight = 36; // Force values range from 0-35

    const curvePoints = s
      .map((p) => {
        const x = padLeft + (p.position / fixedWidth) * plotWidth;
        const y = height - padBottom - (p.force / fixedHeight) * plotHeight;
        return `${x},${y}`;
      })
      .join(" ");

    // Add extra point at the end with position = last position + 1 and force = 0
    if (s.length > 0) {
      const lastPoint = s[s.length - 1]!;
      const endX = padLeft + ((lastPoint.position + 1) / fixedWidth) * plotWidth;
      const endY = height - padBottom - (0 / fixedHeight) * plotHeight; // force = 0
      return `${curvePoints} ${endX},${endY}`;
    }

    return curvePoints;
  })();

  const peakGuide = (() => {
    const s = stroke?.samples ?? [];
    if (s.length === 0) return null;

    // Find the peak position in the actual curve
    let peak: ForceCurveSample = s[0]!;
    for (let i = 1; i < s.length; i++) {
      if (s[i]!.force > peak.force) peak = s[i]!;
    }

    // Fixed dimensions: 21 units wide (0-20) for sample positions, 36 units high (0-35) for force values
    const fixedWidth = 21; // Up to 21 samples per stroke (position 0-20)
    const fixedHeight = 36; // Force values range from 0-35

    // Position guide at the peak of the curve
    const x = padLeft + (peak.position / fixedWidth) * plotWidth;
    const y = height - padBottom - (peak.force / fixedHeight) * plotHeight;

    // Use current force value for label if available, otherwise use peak force
    const labelValue = currentForce ?? peak.force;

    return { x, y, force: labelValue, isCurrentForce: !!currentForce };
  })();

  return (
    <div
      data-testid="force-curve"
      className="min-h-[220px] rounded border border-[var(--panel-border)] bg-[var(--panel-bg)] p-2"
    >
      <div className="mb-1 text-xs text-[var(--text-muted)]">Force Curve</div>
      <div className="flex justify-center">
        <svg
          viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
          className="block h-auto w-full max-w-[600px]"
          preserveAspectRatio="xMidYMid meet"
          style={{ aspectRatio: `${viewBoxWidth}/${viewBoxHeight}` }}
        >
          <rect x={0} y={0} width={viewBoxWidth} height={viewBoxHeight} fill="transparent" />
          {/* Axes with small arrows at both ends */}
          {(() => {
            const ext = 12;
            const arrow = 8;
            // X-axis (horizontal at bottom), start at plot origin, extend only at right end
            const xY = height - padBottom;
            const xStart = padLeft;
            const xEnd = width - padRight + ext;
            // Y-axis (vertical at left), start at plot origin (bottom), extend only at top end
            const yX = padLeft;
            const yTop = padTop - ext;
            const yBottom = height - padBottom;
            return (
              <>
                {/* X-axis */}
                <line
                  data-testid="force-axis-x"
                  x1={xStart}
                  y1={xY}
                  x2={xEnd}
                  y2={xY}
                  stroke="var(--text-muted)"
                  strokeWidth={1}
                />
                {/* X-axis arrow at right end */}
                <line
                  x1={xEnd}
                  y1={xY}
                  x2={xEnd - arrow}
                  y2={xY - arrow / 2}
                  stroke="var(--text-muted)"
                  strokeWidth={1}
                />
                <line
                  x1={xEnd}
                  y1={xY}
                  x2={xEnd - arrow}
                  y2={xY + arrow / 2}
                  stroke="var(--text-muted)"
                  strokeWidth={1}
                />

                {/* Y-axis */}
                <line
                  data-testid="force-axis-y"
                  x1={yX}
                  y1={yTop}
                  x2={yX}
                  y2={yBottom}
                  stroke="var(--text-muted)"
                  strokeWidth={1}
                />
                {/* Y-axis arrow at top end */}
                <line
                  x1={yX}
                  y1={yTop}
                  x2={yX - arrow / 2}
                  y2={yTop + arrow}
                  stroke="var(--text-muted)"
                  strokeWidth={1}
                />
                <line
                  x1={yX}
                  y1={yTop}
                  x2={yX + arrow / 2}
                  y2={yTop + arrow}
                  stroke="var(--text-muted)"
                  strokeWidth={1}
                />
              </>
            );
          })()}
          {/* Horizontal guide with force label */}
          {peakGuide ? (
            <>
              <line
                x1={peakGuide.x}
                y1={peakGuide.y}
                x2={padLeft}
                y2={peakGuide.y}
                stroke="var(--text-muted)"
                strokeWidth={1}
                strokeDasharray="4 4"
              />
              <text
                x={padLeft - 8}
                y={peakGuide.y}
                fill="var(--text-muted)"
                fontSize="12"
                textAnchor="end"
                dominantBaseline="middle"
              >
                {peakGuide.force}
              </text>
            </>
          ) : null}
          {points ? (
            <polyline fill="none" stroke="var(--accent)" strokeWidth={2} points={points} />
          ) : (
            <text x={padLeft} y={viewBoxHeight / 2} fill="var(--text-muted)" fontSize="12">
              No strokes yet
            </text>
          )}
        </svg>
      </div>
    </div>
  );
}

export default ForceCurve;
