import { memo } from "react";

import { niceCeil } from "./geometry";
import { zoneColor } from "./LiveGauge";
import { Label, Panel } from "./Panel";
import { useElementSize } from "../hooks";
import type { StrokeRecord } from "../session/types";
import { classifySpm, type Targets } from "../settings";
import { formatInt } from "../utils/format";

type Props = {
  strokes: StrokeRecord[];
  avgWatts: number;
  /** current power; when given, current and average power are shown beside the bars */
  watts?: number;
  targets: Targets;
  count?: number;
  area?: string;
};

/** Last N strokes: bar height = power, colour = stroke rate vs the target range */
function StrokesWidgetImpl({ strokes, avgWatts, watts, targets, count = 30, area }: Props) {
  const [ref, size] = useElementSize<HTMLDivElement>();
  const recent = strokes.slice(-count);
  const maxW = Math.max(avgWatts, ...recent.map((s) => s.watts), 50);
  const yMax = niceCeil(maxW * 1.08, [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]);
  const { width: w, height: h } = size;
  const slot = w / count;
  const barW = Math.max(2, slot * 0.72);
  const y = (v: number) => h - (Math.max(0, v) / yMax) * (h - 2);
  const offset = count - recent.length;
  const zoneOn = targets.spm.enabled;

  return (
    <Panel area={area} className="flex flex-col gap-1 px-3 pt-2 pb-2" testId="strokes-widget">
      <div className="flex items-center justify-between gap-2">
        <Label>Last {count} strokes · power</Label>
        {zoneOn ? (
          <span className="text-muted flex gap-3 text-[clamp(11px,6cqh,15px)]">
            {(["low", "in", "high"] as const).map((z) => (
              <span key={z} className="flex items-center gap-1 whitespace-nowrap">
                <i
                  className="inline-block h-2.5 w-2.5 rounded-sm"
                  style={{ background: zoneColor(z) }}
                />
                {z === "in" ? "in zone" : z}
              </span>
            ))}
          </span>
        ) : (
          <span className="num text-muted text-[clamp(11px,6cqh,15px)]">{yMax} W</span>
        )}
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-1">
        <div ref={ref} className="relative min-h-0 flex-1">
          {w > 0 && h > 0 && (
            <svg width={w} height={h} className="absolute inset-0 overflow-visible">
              {recent.map((s, i) => {
                const x = (offset + i) * slot + (slot - barW) / 2;
                const top = y(s.watts);
                const last = i === recent.length - 1;
                const color = zoneOn ? zoneColor(classifySpm(s.spm, targets)) : "var(--teal)";
                return (
                  <rect
                    key={s.n}
                    x={x}
                    y={top}
                    width={barW}
                    height={Math.max(1, h - top)}
                    rx={Math.min(3, barW / 4)}
                    fill={color}
                    opacity={last ? 1 : 0.85}
                    stroke={last ? "var(--ink)" : undefined}
                    stroke-width={last ? 2 : undefined}
                    data-testid="stroke-bar"
                    data-zone={classifySpm(s.spm, targets)}
                  />
                );
              })}
              {avgWatts > 0 && (
                <line
                  x1={0}
                  x2={w}
                  y1={y(avgWatts)}
                  y2={y(avgWatts)}
                  stroke="var(--ink)"
                  stroke-width={2}
                  stroke-dasharray="6 5"
                  opacity={0.75}
                />
              )}
              {recent.length === 0 && (
                <text x={w / 2} y={h / 2} text-anchor="middle" fill="var(--muted)" font-size={16}>
                  waiting for the first stroke…
                </text>
              )}
            </svg>
          )}
        </div>
        {watts != null && (
          <div
            className="flex items-baseline justify-between gap-3 leading-none"
            data-testid="strokes-power"
          >
            <div
              className="num text-green font-bold"
              style={{ fontSize: "min(26cqh, 12cqw)" }}
              data-testid="power-now"
            >
              {formatInt(watts)}
              <span className="unit">W</span>
            </div>
            <div
              className="text-muted flex items-center gap-2"
              style={{ fontSize: "min(14cqh, 7cqw)" }}
            >
              <i className="border-ink inline-block w-6 border-t-2 border-dashed opacity-80" />
              <span>avg</span>
              <span className="num text-ink font-semibold" data-testid="power-avg">
                {formatInt(avgWatts)}
              </span>
              <span>W</span>
            </div>
          </div>
        )}
      </div>
    </Panel>
  );
}

const memoStrokesWidget = memo(StrokesWidgetImpl);
export { memoStrokesWidget as StrokesWidget };
