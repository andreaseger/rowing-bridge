import { memo } from "react";

import { linePath, niceCeil, scale } from "./geometry";
import { Label, Panel } from "./Panel";
import { useElementSize } from "../hooks";
import type { ForceCurve } from "../session/types";

type Props = {
  current: ForceCurve | null;
  previous: ForceCurve | null;
  /** optional reference curve, e.g. the session average */
  reference?: ForceCurve | null;
  referenceLabel?: string;
  title?: string;
  area?: string;
};

function lastNonZero(c: ForceCurve | null | undefined): number {
  if (!c) return 0;
  for (let i = c.length - 1; i >= 0; i--) if (c[i]! > 0) return i;
  return 0;
}

/** Force curve of the current stroke vs the previous one, axes auto-scaled */
function ForceCurveWidgetImpl({
  current,
  previous,
  reference,
  referenceLabel = "avg",
  title = "Force",
  area,
}: Props) {
  const [ref, { width: w, height: h }] = useElementSize<HTMLDivElement>();
  const curves = [current, previous, reference].filter(Boolean) as ForceCurve[];
  const lastIdx = Math.max(8, ...curves.map((c) => lastNonZero(c) + 1));
  const peak = Math.max(1, ...curves.flatMap((c) => c));
  const yMax = niceCeil(peak * 1.05, [1, 2, 2.5, 3, 4, 5, 6, 8, 10]);
  const padL = 26;
  const padB = 4;
  const x = scale(0, lastIdx, padL, Math.max(padL + 1, w - 4));
  const y = scale(0, yMax, Math.max(1, h - padB), 6);
  const pts = (c: ForceCurve) =>
    c.slice(0, lastIdx + 1).map((v, i) => [x(i), y(v)] as [number, number]);
  const peakNow = current ? Math.max(...current) : null;

  return (
    <Panel area={area} className="flex flex-col gap-1 px-3 pt-2 pb-2" testId="force-widget">
      <div className="flex items-center justify-between gap-2">
        <Label>{title}</Label>
        <span className="text-muted flex items-center gap-2 text-[clamp(11px,6.5cqh,14px)]">
          <span className="flex items-center gap-1">
            <i className="border-teal inline-block w-3.5 border-t-[3px]" />
            now
          </span>
          <span className="flex items-center gap-1">
            <i className="border-muted inline-block w-3.5 border-t-2 border-dashed" />
            prev
          </span>
          {reference && (
            <span className="flex items-center gap-1">
              <i className="border-gold inline-block w-3.5 border-t-2" />
              {referenceLabel}
            </span>
          )}
        </span>
      </div>
      <div ref={ref} className="relative min-h-0 flex-1">
        {w > 0 && h > 0 && (
          <svg width={w} height={h} className="absolute inset-0">
            {[0, yMax / 2, yMax].map((v) => (
              <g key={v}>
                <line x1={padL} x2={w} y1={y(v)} y2={y(v)} stroke="var(--line)" stroke-width={1} />
                <text x={padL - 5} y={y(v) + 4} text-anchor="end" font-size={11} fill="var(--dim)">
                  {v}
                </text>
              </g>
            ))}
            {reference && (
              <path
                d={linePath(pts(reference))}
                fill="none"
                stroke="var(--gold)"
                stroke-width={1.5}
                opacity={0.8}
              />
            )}
            {previous && (
              <path
                d={linePath(pts(previous))}
                fill="none"
                stroke="var(--muted)"
                stroke-width={2}
                stroke-dasharray="5 4"
                opacity={0.75}
              />
            )}
            {current && (
              <>
                <path
                  d={`${linePath(pts(current))}L${x(lastIdx)} ${y(0)}L${x(0)} ${y(0)}Z`}
                  fill="var(--teal)"
                  opacity={0.18}
                />
                <path
                  d={linePath(pts(current))}
                  fill="none"
                  stroke="var(--teal)"
                  stroke-width={3}
                  stroke-linejoin="round"
                  data-testid="force-current"
                />
              </>
            )}
            {!current && (
              <text x={w / 2} y={h / 2} text-anchor="middle" fill="var(--muted)" font-size={14}>
                no force data yet
              </text>
            )}
            {peakNow != null && (
              <text x={w - 4} y={14} text-anchor="end" font-size={12} fill="var(--muted)">
                peak {peakNow}
              </text>
            )}
          </svg>
        )}
      </div>
    </Panel>
  );
}

const memoForceCurveWidget = memo(ForceCurveWidgetImpl);
export { memoForceCurveWidget as ForceCurveWidget };
