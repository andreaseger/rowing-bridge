import { memo } from "react";

import { linePath, scale } from "./geometry";
import { useElementSize } from "../hooks";
import type { SeriesData, Split } from "../session/types";
import { formatDuration, formatInt, formatOneDecimal, formatPace } from "../utils/format";

export type TimelineMetric = "pace" | "spm" | "watts";

type Props = {
  series: SeriesData;
  metrics?: TimelineMetric[];
  /** only show the last N seconds (live) */
  windowSec?: number;
  /** split boundaries with labels (finish screen) */
  splits?: Split[];
  fastestSplitIndex?: number | null;
  averages?: Partial<Record<TimelineMetric, number>>;
  /** big left-hand labels with the averages */
  showLegend?: boolean;
  title?: string;
  /** bump to re-render when the (mutable) live series grew */
  version?: number;
  area?: string;
  className?: string;
};

const META: Record<
  TimelineMetric,
  { label: string; color: string; unit: string; fmt: (v: number) => string; maxLabel: string }
> = {
  pace: {
    label: "Pace",
    color: "var(--orange)",
    unit: "avg /500m",
    fmt: (v) => formatPace(v, 0),
    maxLabel: "best",
  },
  spm: {
    label: "Rate",
    color: "var(--blue)",
    unit: "avg spm",
    fmt: (v) => formatInt(v),
    maxLabel: "max",
  },
  watts: {
    label: "Power",
    color: "var(--green)",
    unit: "avg W",
    fmt: (v) => formatInt(v),
    maxLabel: "peak",
  },
};

type Bucket = { t: number; pace: number; spm: number; watts: number };

function bucketize(s: SeriesData, from: number, to: number, per: number): Bucket[] {
  const out: Bucket[] = [];
  for (let i = from; i < to; i += per) {
    const end = Math.min(to, i + per);
    let p = 0,
      pn = 0,
      r = 0,
      w = 0,
      n = 0;
    for (let j = i; j < end; j++) {
      const pace = s.pace[j]!;
      if (!Number.isFinite(pace)) continue; // halted
      p += pace;
      pn++;
      r += s.spm[j]!;
      w += s.watts[j]!;
      n++;
    }
    out.push({
      t: s.t[i]!,
      pace: pn ? p / pn : NaN,
      spm: n ? r / n : NaN,
      watts: n ? w / n : NaN,
    });
  }
  return out;
}

function percentile(sorted: number[], q: number): number {
  if (!sorted.length) return NaN;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))));
  return sorted[idx]!;
}

function domain(metric: TimelineMetric, values: number[]): [number, number] {
  const v = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return metric === "pace" ? [100, 180] : [0, 1];
  if (metric === "pace") {
    const lo = Math.max(60, Math.floor((v[0]! - 3) / 5) * 5);
    const hi = Math.min(300, Math.ceil((percentile(v, 0.98) + 3) / 5) * 5);
    return [lo, Math.max(hi, lo + 10)];
  }
  if (metric === "spm") {
    return [Math.max(0, Math.floor(v[0]! - 2)), Math.ceil(v[v.length - 1]! + 2)];
  }
  const lo = Math.max(0, Math.floor((v[0]! - 20) / 25) * 25);
  return [lo, Math.ceil((v[v.length - 1]! * 1.08) / 25) * 25];
}

function ticksFor(lo: number, hi: number, metric: TimelineMetric): number[] {
  const span = hi - lo;
  const steps = metric === "pace" ? [5, 10, 15, 30, 60] : [1, 2, 4, 5, 10, 20, 25, 50, 100, 200];
  const step = steps.find((s) => span / s <= 4) ?? steps[steps.length - 1]!;
  const out: number[] = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) out.push(t);
  return out;
}

function timeStep(duration: number, maxLabels: number): number {
  return (
    [15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200].find((s) => duration / s <= maxLabels) ??
    7200
  );
}

/** Stacked pace / rate / power charts over time */
function TimelineChartImpl({
  series,
  metrics = ["pace", "spm", "watts"],
  windowSec,
  splits,
  fastestSplitIndex,
  averages = {},
  showLegend = false,
  title,
  area,
  className = "",
}: Props) {
  const [ref, { width, height }] = useElementSize<HTMLDivElement>();
  const n = series.t.length;
  const tLast = n ? series.t[n - 1]! : 0;
  let from = 0;
  if (windowSec != null) {
    while (from < n && series.t[from]! < tLast - windowSec) from++;
  }
  // the big legend column only fits on wide charts
  const legendW = showLegend && width >= 520 ? 104 : 0;
  const axisW = 40;
  const topH = splits?.length ? 20 : title ? 22 : 4;
  const bottomH = 22;
  const gap = 10;
  const plotW = Math.max(10, width - legendW - axisW);
  const rowH = Math.max(
    20,
    (height - topH - bottomH - gap * (metrics.length - 1)) / metrics.length,
  );
  const per = Math.max(1, Math.ceil((n - from) / Math.max(10, plotW / 3)));
  const buckets = bucketize(series, from, n, per);
  const t0 = windowSec != null ? Math.max(0, tLast - windowSec) : 0;
  const t1 = Math.max(t0 + 10, tLast);
  const x = scale(t0, t1, legendW, legendW + plotW);
  const step = timeStep(t1 - t0, Math.max(2, Math.min(7, Math.floor(plotW / 70))));
  const xTicks: number[] = [];
  if (windowSec != null) {
    // relative to now: "now", "−1:00", …
    for (let t = tLast; t >= t0; t -= step) xTicks.unshift(t);
  } else {
    for (let t = Math.ceil(t0 / step) * step; t <= t1; t += step) xTicks.push(t);
  }

  return (
    <section
      className={`panel widget relative px-3 pt-2 pb-1 ${className}`}
      style={{ gridArea: area }}
      data-testid="timeline-chart"
    >
      {title && (
        <span className="lbl absolute top-2 left-3 text-[clamp(11px,4cqh,15px)]">{title}</span>
      )}
      <div ref={ref} className="h-full w-full">
        {width > 0 && height > 0 && (
          <svg width={width} height={height}>
            {splits &&
              (() => {
                let acc = 0;
                return splits.map((s) => {
                  acc += s.timeSec;
                  const xb = x(acc);
                  const mid = x(acc - s.timeSec / 2);
                  const fast = s.index === fastestSplitIndex;
                  return (
                    <g key={s.index}>
                      {!s.partial && (
                        <line
                          x1={xb}
                          x2={xb}
                          y1={topH}
                          y2={height - bottomH}
                          stroke="var(--line2)"
                          stroke-dasharray="3 4"
                        />
                      )}
                      {x(acc) - x(acc - s.timeSec) >= 100 && (
                        <text
                          x={mid}
                          y={14}
                          text-anchor="middle"
                          font-size={13}
                          fill={fast ? "var(--teal)" : "var(--muted)"}
                          font-weight={fast ? 700 : 500}
                        >
                          {s.partial ? `${Math.round(s.toM - s.fromM)} m` : `${s.toM} m`} ·{" "}
                          {formatPace(s.paceSec)}
                        </text>
                      )}
                    </g>
                  );
                });
              })()}
            {metrics.map((m, k) => {
              const top = topH + k * (rowH + gap);
              const bottom = top + rowH;
              const vals = buckets.map((b) => b[m]);
              const [lo, hi] = domain(m, vals);
              // pace: faster (smaller) is up
              const y =
                m === "pace"
                  ? scale(lo, hi, top + 3, bottom - 3)
                  : scale(lo, hi, bottom - 3, top + 3);
              const pts = buckets.map(
                (b) =>
                  [
                    x(b.t + (per * series.intervalSec) / 2),
                    Number.isFinite(b[m]) ? y(Math.min(hi, Math.max(lo, b[m]))) : null,
                  ] as [number, number | null],
              );
              const line = linePath(pts);
              let best = -1;
              vals.forEach((v, i) => {
                if (!Number.isFinite(v)) return;
                if (best < 0 || (m === "pace" ? v < vals[best]! : v > vals[best]!)) best = i;
              });
              const avg = averages[m];
              const meta = META[m];
              return (
                <g key={m}>
                  <rect
                    x={legendW}
                    y={top}
                    width={plotW}
                    height={rowH}
                    fill="var(--bg)"
                    opacity={0.35}
                    stroke="var(--line)"
                  />
                  {ticksFor(lo, hi, m).map((tv) => (
                    <g key={tv}>
                      <line
                        x1={legendW}
                        x2={legendW + plotW}
                        y1={y(tv)}
                        y2={y(tv)}
                        stroke="var(--line)"
                        opacity={0.6}
                      />
                      <text
                        x={legendW + plotW + 6}
                        y={y(tv) + 4}
                        font-size={12}
                        fill="var(--muted)"
                      >
                        {meta.fmt(tv)}
                      </text>
                    </g>
                  ))}
                  {line && (
                    <path
                      d={`${line}`}
                      fill="none"
                      stroke={meta.color}
                      stroke-width={2.2}
                      stroke-linejoin="round"
                      data-testid={`timeline-${m}`}
                    />
                  )}
                  {avg != null && avg > 0 && avg >= lo && avg <= hi && (
                    <line
                      x1={legendW}
                      x2={legendW + plotW}
                      y1={y(avg)}
                      y2={y(avg)}
                      stroke="var(--ink)"
                      stroke-width={1.5}
                      stroke-dasharray="6 5"
                      opacity={0.7}
                    />
                  )}
                  {best >= 0 && windowSec == null && (
                    <g>
                      <circle
                        cx={pts[best]![0]}
                        cy={pts[best]![1]!}
                        r={4.5}
                        fill={meta.color}
                        stroke="var(--panel)"
                        stroke-width={2}
                      />
                      <text
                        x={Math.min(pts[best]![0] + 10, legendW + plotW - 90)}
                        y={Math.max(top + 14, pts[best]![1]! + (m === "pace" ? 4 : 4))}
                        font-size={14}
                        font-weight={600}
                        fill="var(--ink)"
                      >
                        {meta.maxLabel} {meta.fmt(vals[best]!)}
                        {m === "spm" ? " spm" : m === "watts" ? " W" : ""}
                      </text>
                    </g>
                  )}
                  {legendW === 0 && (
                    <text
                      x={legendW + 6}
                      y={windowSec == null ? top + rowH - 6 : top + 15}
                      font-size={12}
                      font-weight={600}
                      fill={meta.color}
                      stroke="var(--panel)"
                      stroke-width={4}
                      paint-order="stroke"
                      letter-spacing={1}
                      style={{ fontFamily: "var(--font-sans)" }}
                    >
                      {meta.label.toUpperCase()}
                    </text>
                  )}
                  {legendW > 0 && (
                    <g>
                      <text
                        x={0}
                        y={top + 16}
                        font-size={13}
                        font-weight={600}
                        fill="var(--muted)"
                        letter-spacing={1}
                        style={{ fontFamily: "var(--font-sans)" }}
                      >
                        {meta.label.toUpperCase()}
                      </text>
                      <text
                        x={0}
                        y={top + 16 + Math.min(34, rowH * 0.42)}
                        font-size={Math.min(32, rowH * 0.36)}
                        font-weight={600}
                        fill={meta.color}
                      >
                        {avg != null && avg > 0
                          ? m === "pace"
                            ? formatPace(avg)
                            : m === "spm"
                              ? formatOneDecimal(avg)
                              : formatInt(avg)
                          : "–"}
                      </text>
                      {rowH > 70 && (
                        <text
                          x={0}
                          y={top + 34 + Math.min(34, rowH * 0.42)}
                          font-size={13}
                          fill="var(--muted)"
                          style={{ fontFamily: "var(--font-sans)" }}
                        >
                          {meta.unit}
                        </text>
                      )}
                    </g>
                  )}
                </g>
              );
            })}
            {xTicks.map((t) => (
              <text
                key={t}
                x={x(t)}
                y={height - 6}
                text-anchor={
                  x(t) - legendW < 20 ? "start" : legendW + plotW - x(t) < 20 ? "end" : "middle"
                }
                font-size={13}
                fill="var(--muted)"
              >
                {windowSec != null
                  ? t === tLast
                    ? "now"
                    : `−${formatDuration(tLast - t)}`
                  : formatDuration(t)}
              </text>
            ))}
          </svg>
        )}
      </div>
    </section>
  );
}

const memoTimelineChart = memo(TimelineChartImpl);
export { memoTimelineChart as TimelineChart };
