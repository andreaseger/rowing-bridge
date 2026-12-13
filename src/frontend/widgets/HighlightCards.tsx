import { memo } from "react";

import { linePath, scale } from "./geometry";
import type { Highlight } from "../session/highlights";
import type { SeriesData } from "../session/types";

const SW = 210;
const SH = 34;

function Sparkline({ series, h }: { series: SeriesData; h: Highlight }) {
  const tEnd = series.t[series.t.length - 1] ?? 1;
  // skip the first seconds (getting up to speed) to keep the scale useful
  const skip = Math.min(10, tEnd * 0.02);
  const xs = scale(0, Math.max(1, tEnd), 0, SW);
  const values = series[h.metric === "watts" ? "watts" : h.metric];
  const finite: number[] = [];
  values.forEach((v, i) => {
    if (series.t[i]! >= skip && Number.isFinite(v) && (h.metric !== "pace" || v > 0))
      finite.push(v);
  });
  finite.sort((a, b) => a - b);
  const lo = finite[0] ?? 0;
  const hi = finite[finite.length - 1] ?? 1;
  const pSlow = finite[Math.floor(finite.length * 0.97)] ?? hi;
  const ys = h.metric === "pace" ? scale(lo, pSlow, 2, SH - 2) : scale(lo, hi, SH - 2, 2);
  const pts = series.t.map(
    (t, i) =>
      [
        xs(t),
        t < skip || !Number.isFinite(values[i]!) || (h.metric !== "spm" && values[i]! <= 0)
          ? null
          : ys(h.metric === "pace" ? Math.min(values[i]!, pSlow) : values[i]!),
      ] as [number, number | null],
  );
  const inWin = pts.map((p, i) =>
    series.t[i]! >= h.window[0] - 3 && series.t[i]! <= h.window[1] + 3
      ? p
      : ([p[0], null] as [number, null]),
  );
  const wx0 = xs(Math.max(0, h.window[0]));
  const wx1 = Math.max(wx0 + 3, xs(h.window[1]));
  return (
    <svg
      width="100%"
      height={SH}
      viewBox={`0 0 ${SW} ${SH}`}
      preserveAspectRatio="none"
      className="mt-auto block"
    >
      <rect x={wx0} y={0} width={wx1 - wx0} height={SH} fill={h.color} fill-opacity={0.18} />
      <path
        d={linePath(pts)}
        fill="none"
        stroke="var(--muted)"
        stroke-opacity={0.7}
        stroke-width={1.4}
        vector-effect="non-scaling-stroke"
      />
      <path
        d={linePath(inWin)}
        fill="none"
        stroke={h.color}
        stroke-width={2.2}
        vector-effect="non-scaling-stroke"
      />
    </svg>
  );
}

type Props = { highlights: Highlight[]; series: SeriesData; className?: string };

/** Numbered highlight cards with a context sparkline each */
function HighlightCardsImpl({ highlights, series, className = "" }: Props) {
  return (
    <div className={`grid grid-cols-2 gap-2.5 ${className}`} data-testid="highlight-cards">
      {highlights.map((h) => (
        <div key={h.n} className="panel widget flex min-h-0 flex-col px-3 pt-2 pb-1.5">
          <div className="flex items-center gap-2">
            <span
              className="num text-on-accent inline-flex h-5 w-5 items-center justify-center rounded-full text-[12px] font-bold"
              style={{ background: h.color }}
            >
              {h.n}
            </span>
            <span className="lbl truncate text-[11px]">{h.title}</span>
          </div>
          <div className="num mt-0.5 text-[clamp(24px,min(22cqh,13cqw),48px)] leading-none">
            {h.value}
            <span className="unit">{h.unit}</span>
          </div>
          <div className="text-muted mt-1 text-[clamp(11px,min(9cqh,5.4cqw),15px)] leading-tight">
            {h.sub.filter(Boolean).map((s) => (
              <div key={s} className="truncate">
                {s}
              </div>
            ))}
          </div>
          <Sparkline series={series} h={h} />
        </div>
      ))}
    </div>
  );
}

const memoHighlightCards = memo(HighlightCardsImpl);
export { memoHighlightCards as HighlightCards };
