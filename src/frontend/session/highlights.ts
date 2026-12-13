import type { SeriesData, SessionSnapshot } from "./types";
import {
  formatDelta,
  formatDuration,
  formatInt,
  formatOneDecimal,
  formatPace,
} from "../utils/format";

export type HighlightMetric = "pace" | "spm" | "watts";

export type Highlight = {
  n: number;
  color: string;
  title: string;
  value: string;
  unit: string;
  sub: string[];
  /** distance range to mark on the finish ring */
  arc?: [number, number];
  /** distance for the numbered badge */
  atM: number;
  metric: HighlightMetric;
  /** time window (s) highlighted in the sparkline */
  window: [number, number];
};

function interp(xs: number[], ys: number[], x: number): number {
  if (!xs.length) return 0;
  if (x <= xs[0]!) return ys[0]!;
  for (let i = 1; i < xs.length; i++) {
    if (xs[i]! >= x) {
      const x0 = xs[i - 1]!;
      const x1 = xs[i]!;
      return x1 === x0 ? ys[i]! : ys[i - 1]! + ((x - x0) / (x1 - x0)) * (ys[i]! - ys[i - 1]!);
    }
  }
  return ys[ys.length - 1]!;
}

export const distanceAtTime = (s: SeriesData, t: number) => interp(s.t, s.distance, t);

/** Numbered highlights of a session: fastest split, peak power, max rate, steady stretch */
export function buildHighlights(snap: SessionSnapshot): Highlight[] {
  const out: Highlight[] = [];
  const { totals } = snap;
  const fast = snap.fastestSplit;
  if (fast) {
    let start = 0;
    for (const s of snap.splits) {
      if (s.index === fast.index) break;
      start += s.timeSec;
    }
    out.push({
      n: 0,
      color: "var(--orange)",
      title: "Fastest split",
      value: formatPace(fast.paceSec),
      unit: "/500m",
      sub: [
        `${fast.fromM}–${Math.round(fast.toM)} m · ${formatDelta(fast.paceSec - totals.avgPaceSec)} vs avg`,
        `${formatOneDecimal(fast.spm)} spm · ${formatInt(fast.watts)} W`,
      ],
      arc: [fast.fromM, fast.toM],
      atM: (fast.fromM + fast.toM) / 2,
      metric: "pace",
      window: [start, start + fast.timeSec],
    });
  }
  if (snap.maxWatts) {
    const m = snap.maxWatts;
    const ratio = totals.avgWatts > 0 ? m.value / totals.avgWatts : 0;
    out.push({
      n: 0,
      color: "var(--green)",
      title: "Peak power",
      value: formatInt(m.value),
      unit: "W",
      sub: [
        `at ${formatDuration(m.tSec)} (${Math.round(m.distanceM)} m)`,
        ratio ? `${ratio.toFixed(1)}× your session average` : "",
      ],
      atM: m.distanceM,
      metric: "watts",
      window: [m.tSec - 4, m.tSec + 4],
    });
  }
  if (snap.maxSpm) {
    const m = snap.maxSpm;
    out.push({
      n: 0,
      color: "var(--blue)",
      title: "Max stroke rate",
      value: formatInt(m.value),
      unit: "spm",
      sub: [
        `at ${formatDuration(m.tSec)} (${Math.round(m.distanceM)} m)`,
        `avg ${formatOneDecimal(totals.avgSpm)} · σ ${formatOneDecimal(snap.spmStdDev)} spm`,
      ],
      atM: m.distanceM,
      metric: "spm",
      window: [m.tSec - 4, m.tSec + 4],
    });
  }
  if (snap.steady) {
    const st = snap.steady;
    const d0 = distanceAtTime(snap.series, st.fromSec);
    const d1 = distanceAtTime(snap.series, st.toSec);
    out.push({
      n: 0,
      color: "var(--teal)",
      title: "Longest steady stretch",
      value: formatDuration(st.toSec - st.fromSec),
      unit: "min",
      sub: [
        `${formatDuration(st.fromSec)}–${formatDuration(st.toSec)} · ${Math.round(st.meters)} m`,
        `held ${formatPace(st.paceSec, 0)} /500m within ±${st.toleranceSec} s`,
      ],
      arc: [d0, d1],
      atM: (d0 + d1) / 2,
      metric: "pace",
      window: [st.fromSec, st.toSec],
    });
  }
  return out.map((h, i) => ({ ...h, n: i + 1 }));
}
