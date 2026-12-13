import { memo } from "react";

import { arcPath, polar } from "./geometry";
import type { Highlight } from "../session/highlights";
import type { SessionSnapshot } from "../session/types";
import {
  formatDistance,
  formatDuration,
  formatInt,
  formatOneDecimal,
  formatPace,
} from "../utils/format";

type Props = {
  snapshot: SessionSnapshot;
  highlights: Highlight[];
  lapDistanceM: number;
  className?: string;
};

const TICKS = 100;
const MAX_RINGS = 4;

/** Ring unit: the lap distance, or a larger round distance so ≤ 4 rings are drawn */
export function ringUnit(distanceM: number, lapDistanceM: number): number {
  const units = [lapDistanceM, 1000, 2000, 5000, 10000, 20000, 50000, 100000].filter(
    (u) => u >= lapDistanceM,
  );
  return units.find((u) => Math.ceil(distanceM / u) <= MAX_RINGS) ?? units[units.length - 1]!;
}

function paceAt(snapshot: SessionSnapshot, m: number): number {
  const { distance, pace } = snapshot.series;
  // first sample at/after m with a pace; walk a little to skip halted samples
  let i = distance.findIndex((d) => d >= m);
  if (i < 0) i = distance.length - 1;
  for (let k = 0; k < 8 && i + k < pace.length; k++) {
    if (Number.isFinite(pace[i + k]!)) return pace[i + k]!;
  }
  return NaN;
}

function unitLabel(u: number): string {
  return u >= 1000 ? `${u / 1000} km` : `${u} m`;
}

/**
 * The live gauge frozen at the end of the session: ticks trace the pace around
 * the distance (longer = faster), rings show laps, badges mark the highlights.
 */
/** min angle between badge centres at r=151 so 9.5 px badges don't overlap */
const BADGE_MIN_DEG = 8.5;

/**
 * Nudge badge angles apart (short sessions put several highlights at almost
 * the same distance). Keeps input order; only moves badges forward.
 */
export function spreadAngles(angles: number[]): number[] {
  const order = angles.map((a, i) => i).sort((i, j) => angles[i]! - angles[j]!);
  const out = [...angles];
  let prev = -Infinity;
  for (const i of order) {
    const a = Math.max(out[i]!, prev + BADGE_MIN_DEG);
    out[i] = a;
    prev = a;
  }
  return out;
}

function FinishGaugeImpl({ snapshot, highlights, lapDistanceM, className = "" }: Props) {
  const { totals } = snapshot;
  const dist = Math.max(1, totals.distanceM);
  const angOf = (m: number) => (m / dist) * 360 + 180;

  // pace per tick, smoothed over its slice of distance
  const paces = Array.from({ length: TICKS }, (_, i) =>
    paceAt(snapshot, ((i + 0.5) / TICKS) * dist),
  );
  const finite = paces.filter(Number.isFinite).sort((a, b) => a - b);
  const pFast = finite[Math.floor(finite.length * 0.02)] ?? 100;
  const pSlow = finite[Math.floor(finite.length * 0.98)] ?? 180;
  const span = Math.max(5, pSlow - pFast);

  const unit = ringUnit(totals.distanceM, lapDistanceM);
  const rings = Math.max(1, Math.ceil(totals.distanceM / unit));
  const fullLaps = Math.floor(totals.distanceM / unit);
  const rest = Math.round(totals.distanceM - fullLaps * unit);

  return (
    <div
      className={`relative flex items-center justify-center ${className}`}
      data-testid="finish-gauge"
    >
      <svg viewBox="-170 -170 340 340" className="h-full max-h-full w-full max-w-full">
        {paces.map((p, i) => {
          const a = angOf(((i + 0.5) / TICKS) * dist);
          const k = Number.isFinite(p) ? Math.max(0, Math.min(1, (pSlow - p) / span)) : 0;
          const [x1, y1] = polar(117, a);
          const [x2, y2] = polar(125 + k * 20, a);
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={Number.isFinite(p) ? "var(--orange)" : "var(--track)"}
              stroke-opacity={0.35 + k * 0.65}
              stroke-width={3}
              stroke-linecap="round"
            />
          );
        })}
        {Array.from({ length: rings }, (_, l) => {
          const r = 104 - l * 10;
          const frac = Math.min(1, (totals.distanceM - l * unit) / unit);
          const c = 2 * Math.PI * r;
          const [ex, ey] = polar(r, frac * 360 + 180);
          return (
            <g key={l}>
              <circle
                r={r}
                fill="none"
                stroke="var(--muted)"
                stroke-opacity={0.14}
                stroke-width={7}
              />
              <circle
                r={r}
                fill="none"
                stroke="var(--teal)"
                stroke-opacity={1 - l * 0.13}
                stroke-width={7}
                stroke-dasharray={`${(c * frac).toFixed(2)} ${c.toFixed(2)}`}
                transform="rotate(90)"
              />
              {frac < 1 && (
                <circle
                  cx={ex}
                  cy={ey}
                  r={5}
                  fill="var(--ink)"
                  stroke="var(--bg)"
                  stroke-width={2}
                />
              )}
            </g>
          );
        })}
        {(() => {
          const [x1, y1] = polar(104 - rings * 10 + 6, 180);
          const [x2, y2] = polar(150, 180);
          return (
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="var(--ink)"
              stroke-opacity={0.5}
              stroke-dasharray="2 2"
            />
          );
        })()}
        {/* all arcs first, so no arc is drawn over an earlier badge */}
        {highlights.map(
          (h) =>
            h.arc &&
            h.arc[1] > h.arc[0] && (
              <path
                key={`arc-${h.n}`}
                d={arcPath(152, angOf(h.arc[0]), angOf(h.arc[1]))}
                fill="none"
                stroke={h.color}
                stroke-width={2.5}
                stroke-linecap="round"
              />
            ),
        )}
        {spreadAngles(highlights.map((h) => angOf(h.atM))).map((a, i) => {
          const h = highlights[i]!;
          const [bx, by] = polar(151, a);
          return (
            <g key={h.n}>
              <circle
                cx={bx}
                cy={by}
                r={9.5}
                fill={h.color}
                stroke="var(--bg)"
                stroke-width={2.5}
              />
              <text
                x={bx}
                y={by + 4.2}
                text-anchor="middle"
                font-size={12}
                font-weight={700}
                fill="var(--on-accent)"
              >
                {h.n}
              </text>
            </g>
          );
        })}
        <text
          y={-40}
          text-anchor="middle"
          font-size={10.5}
          font-weight={700}
          letter-spacing="0.16em"
          fill="var(--teal)"
          style={{ fontFamily: "var(--font-sans)" }}
        >
          FINISHED
        </text>
        <text
          y={2}
          text-anchor="middle"
          font-size={totals.timeSec >= 3600 ? 36 : 44}
          font-weight={700}
          fill="var(--ink)"
          data-testid="finish-time"
        >
          {formatDuration(totals.timeSec)}
        </text>
        <text
          y={30}
          text-anchor="middle"
          font-size={24}
          font-weight={600}
          fill="var(--gold)"
          data-testid="finish-distance"
        >
          {formatDistance(totals.distanceM)} m
        </text>
        <text y={51} text-anchor="middle" font-size={16} font-weight={600} fill="var(--orange)">
          {formatPace(totals.avgPaceSec)}
          <tspan fill="var(--muted)" font-size={11} font-weight={500}>
            {" "}
            avg /500m
          </tspan>
        </text>
        <text y={66} text-anchor="middle" font-size={10.5} fill="var(--muted)">
          {fullLaps} × {unitLabel(unit)}
          {rest > 0 ? ` + ${rest} m` : ""}
        </text>
      </svg>
      <div className="text-dim absolute top-1.5 right-0 left-0 hidden text-center text-[10.5px] @[420px]:block">
        ticks = pace (longer = faster) · rings = {unitLabel(unit)} laps
      </div>
      <Corner className="top-2 left-2.5" label="Strokes" value={formatInt(totals.strokes)} />
      <Corner
        className="top-2 right-2.5"
        label="Avg rate"
        value={formatOneDecimal(totals.avgSpm)}
        unit="spm"
        color="var(--blue)"
      />
      <Corner
        className="bottom-2 left-2.5"
        label="Avg power"
        value={formatInt(totals.avgWatts)}
        unit="W"
        color="var(--green)"
      />
      <Corner
        className="right-2.5 bottom-2"
        label="Energy"
        value={formatInt(totals.kcal)}
        unit="kcal"
      />
    </div>
  );
}

function Corner(props: {
  className: string;
  label: string;
  value: string;
  unit?: string;
  color?: string;
}) {
  return (
    <div className={`absolute flex flex-col items-center ${props.className}`}>
      <span className="lbl text-[10px]">{props.label}</span>
      <span className="num text-[19px] leading-5" style={{ color: props.color }}>
        {props.value}
        {props.unit && <span className="unit text-[11px]">{props.unit}</span>}
      </span>
    </div>
  );
}

const memoFinishGauge = memo(FinishGaugeImpl);
export { memoFinishGauge as FinishGauge };
