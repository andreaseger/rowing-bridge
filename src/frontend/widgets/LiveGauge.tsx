import { memo } from "react";

import { arcPath, clamp, polar } from "./geometry";
import type { Targets } from "../settings";
import { formatDistance, formatElapsedCompact, formatPace } from "../utils/format";

export type LiveGaugeProps = {
  elapsedSec: number;
  distanceM: number;
  /** s/500m, 0 while halted */
  paceSec: number;
  spm: number;
  lapDistanceM: number;
  targets: Targets;
};

const OUTER_TICKS = 100;
const TICK_R0 = 175;
const TICK_R1 = 201;
const LAP_R = 164;
const FACE_R = 157;
const DIAL_R = 145;
/** half the sweep of the stroke rate dial */
const DIAL_DEG = 64;

export function zoneColor(zone: "low" | "in" | "high" | "none"): string {
  switch (zone) {
    case "in":
      return "var(--green)";
    case "high":
      return "var(--red)";
    default:
      return "var(--blue)";
  }
}

/** Colour for the current pace against the target pace (1 s tolerance) */
export function paceColor(paceSec: number, targets: Targets): string {
  if (!targets.pace.enabled || !(paceSec > 0)) return "var(--orange)";
  return paceSec <= targets.pace.seconds + 1 ? "var(--green)" : "var(--red)";
}

function dialRange(targets: Targets) {
  const mid = targets.spm.enabled ? (targets.spm.min + targets.spm.max) / 2 : 22;
  const half = targets.spm.enabled ? Math.max(8, (targets.spm.max - targets.spm.min) / 2 + 4) : 8;
  return { mid, half, lo: mid - half, hi: mid + half };
}

function spmZone(spm: number, targets: Targets) {
  if (!targets.spm.enabled || !(spm > 0)) return "none" as const;
  if (spm < targets.spm.min) return "low" as const;
  if (spm > targets.spm.max) return "high" as const;
  return "in" as const;
}

/**
 * The live gauge: 100 outer ticks = metres in the current 100 m, the lap ring =
 * progress through the lap distance, a stroke rate dial (with the target band)
 * on top and distance / pace / elapsed time in the centre.
 */
function LiveGaugeImpl({
  elapsedSec,
  distanceM,
  paceSec,
  spm,
  lapDistanceM,
  targets,
}: LiveGaugeProps) {
  const dist = Math.max(0, Math.floor(distanceM));
  const activeTicks = dist % 100;
  const lap = Math.max(100, lapDistanceM);
  const lapFrac = (dist % lap) / lap;
  const lapCirc = 2 * Math.PI * LAP_R;

  const range = dialRange(targets);
  const spmDeg = (v: number) =>
    clamp(((v - range.mid) / range.half) * DIAL_DEG, -DIAL_DEG, DIAL_DEG);
  const zone = spmZone(spm, targets);
  const needleDeg = spm > 0 ? spmDeg(spm) : -DIAL_DEG;
  const labelStep = Math.max(2, Math.round((range.half * 0.75) / 2) * 2);
  const labelLo = Math.round(range.mid) - labelStep;
  const labelHi = Math.round(range.mid) + labelStep;

  const dialTicks: number[] = [];
  for (let v = Math.ceil(range.lo / 2) * 2; v <= range.hi; v += 2) dialTicks.push(v);

  const distance = formatDistance(dist);
  const distanceSize = distance.length > 5 ? 80 : 92;

  return (
    <svg
      viewBox="-206 -206 412 412"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="Live gauge"
      data-testid="live-gauge"
    >
      <defs>
        <radialGradient id="gauge-face" cx="50%" cy="50%" r="50%">
          <stop offset="0" stop-color="var(--face-1)" />
          <stop offset="1" stop-color="var(--face-2)" />
        </radialGradient>
      </defs>
      <circle r={FACE_R} fill="url(#gauge-face)" />

      {/* 100 ticks: metres in the current 100 m, starting at the bottom */}
      <g>
        {Array.from({ length: OUTER_TICKS }, (_, i) => {
          const deg = 180 + (i / OUTER_TICKS) * 360;
          const major = i % 10 === 0;
          const [x1, y1] = polar(major ? TICK_R0 - 6 : TICK_R0, deg);
          const [x2, y2] = polar(TICK_R1, deg);
          const active = i < activeTicks;
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={active ? "var(--gold)" : major ? "var(--track-hi)" : "var(--track)"}
              stroke-width={3.5}
              data-testid="outer-tick"
              data-active={active}
            />
          );
        })}
      </g>

      {/* lap ring */}
      <circle r={LAP_R} fill="none" stroke="var(--raised)" stroke-width={14} />
      <circle
        r={LAP_R}
        fill="none"
        stroke="var(--teal)"
        stroke-width={14}
        stroke-dasharray={`${(lapCirc * lapFrac).toFixed(2)} ${lapCirc.toFixed(2)}`}
        transform="rotate(90)"
        data-testid="lap-ring"
        data-progress={lapFrac.toFixed(3)}
      />

      {/* stroke rate dial */}
      <path
        d={arcPath(DIAL_R, -DIAL_DEG, DIAL_DEG)}
        fill="none"
        stroke="var(--raised)"
        stroke-width={10}
        stroke-linecap="round"
      />
      {targets.spm.enabled && (
        <path
          d={arcPath(DIAL_R, spmDeg(targets.spm.min), spmDeg(targets.spm.max))}
          fill="none"
          stroke="var(--green)"
          stroke-width={10}
          opacity={0.85}
          data-testid="spm-zone"
        />
      )}
      {spm > 0 && (
        <path
          d={arcPath(DIAL_R, -DIAL_DEG, needleDeg)}
          fill="none"
          stroke={zoneColor(zone)}
          stroke-width={4}
          stroke-linecap="round"
          opacity={0.9}
        />
      )}
      {dialTicks.map((v) => {
        const [x1, y1] = polar(DIAL_R - 14, spmDeg(v));
        const [x2, y2] = polar(DIAL_R - 9, spmDeg(v));
        return (
          <line
            key={v}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="var(--muted)"
            stroke-width={2}
            opacity={0.6}
          />
        );
      })}
      {[labelLo, labelHi].map((v) => {
        const [x, y] = polar(DIAL_R - 30, spmDeg(v));
        return (
          <text key={v} x={x} y={y + 5} text-anchor="middle" fill="var(--muted)" font-size={14}>
            {v}
          </text>
        );
      })}
      {(() => {
        const [x1, y1] = polar(DIAL_R - 12, needleDeg);
        const [x2, y2] = polar(DIAL_R + 10, needleDeg);
        return (
          <line
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="var(--ink)"
            stroke-width={5}
            stroke-linecap="round"
            opacity={spm > 0 ? 1 : 0.35}
            data-testid="spm-needle"
          />
        );
      })()}

      {/* centre */}
      <text
        y={-74}
        text-anchor="middle"
        fill={zoneColor(zone)}
        font-size={66}
        font-weight={700}
        data-testid="gauge-spm"
      >
        {Math.round(spm)}
      </text>
      <text
        y={-54}
        text-anchor="middle"
        fill="var(--muted)"
        font-size={15}
        font-weight={600}
        letter-spacing={1.5}
        style={{ fontFamily: "var(--font-sans)" }}
      >
        SPM
      </text>
      <text
        y={30}
        text-anchor="middle"
        fill="var(--gold)"
        font-size={distanceSize}
        font-weight={700}
        letter-spacing={-1}
        data-testid="gauge-distance"
      >
        {distance}
        <tspan font-size={30} font-weight={600} dx={4}>
          m
        </tspan>
      </text>
      <text
        y={82}
        text-anchor="middle"
        fill={paceColor(paceSec, targets)}
        font-size={42}
        font-weight={600}
        data-testid="gauge-pace"
      >
        {formatPace(paceSec)}
        <tspan fill="var(--muted)" font-size={15} font-weight={500} dx={4}>
          /500m
        </tspan>
      </text>
      <text
        y={130}
        text-anchor="middle"
        fill="var(--ink)"
        font-size={42}
        font-weight={600}
        data-testid="gauge-elapsed"
      >
        {formatElapsedCompact(elapsedSec)}
      </text>
    </svg>
  );
}

const memoLiveGauge = memo(LiveGaugeImpl);
export { memoLiveGauge as LiveGauge };
