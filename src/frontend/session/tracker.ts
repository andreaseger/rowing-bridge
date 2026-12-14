import type {
  CurrentSplit,
  Extreme,
  ForceCurve,
  LiveView,
  SeriesData,
  SessionSnapshot,
  Split,
  SteadyStretch,
  StrokeRecord,
} from "./types";

import type { ForceCurveStroke, Telemetry } from "@/features";

export const SPLIT_METERS = 500;
export const FORCE_POSITIONS = 24;

const RECENT_STROKES = 30;
/** 4 h at 1 Hz; once full the series halves its resolution */
const MAX_SERIES_SAMPLES = 14_400;
/** once full every other stroke is dropped */
const MAX_STROKES = 20_000;
/** gaps longer than this (BLE hiccups) are not integrated into averages */
const MAX_FRAME_GAP_SEC = 2;
/** distance that starts the session even without a stroke count increment */
const START_DISTANCE_M = 5;
/** before the start, jumps larger than this are stale device totals, not rowing */
const MAX_START_JUMP_M = 30;
const MAX_START_JUMP_STROKES = 3;
/** a first distance increase older than this is treated as coasting, not the start */
const STALE_MOVE_MS = 5_000;
/** force curves with a lower peak are ignored for the average curve */
const MIN_CURVE_PEAK = 5;
const MAX_VALID_PACE_SEC = 20 * 60;
const STEADY_BUCKET_SEC = 5;
const STEADY_TOLERANCE_SEC = 4;

/**
 * Turns a device total (distance, strokes, kcal) into a monotonic session
 * counter. A value that goes backwards means the device was reset: what was
 * counted so far is kept and counting continues from the new value.
 */
class ResettableCounter {
  private base: number | null = null;
  private accumulated = 0;
  private last: number | null = null;

  update(raw: number | undefined): number {
    if (raw == null || !Number.isFinite(raw)) return this.value;
    if (this.base == null || this.last == null) {
      this.base = raw;
      this.last = raw;
      return this.value;
    }
    if (raw < this.last) {
      // A real device reset drops to (near) zero; small dips are jitter and
      // must not be counted as a reset, which would double the total.
      if (raw > this.last / 2) return this.value;
      this.accumulated += this.last - this.base;
      this.base = 0;
    }
    this.last = raw;
    return this.value;
  }

  get value(): number {
    if (this.base == null || this.last == null) return 0;
    return this.accumulated + this.last - this.base;
  }
}

function finiteOr(v: number | undefined, fallback = 0): number {
  return v != null && Number.isFinite(v) ? v : fallback;
}

function mean(values: number[]): number {
  let sum = 0;
  let n = 0;
  for (const v of values) {
    if (!Number.isFinite(v)) continue;
    sum += v;
    n++;
  }
  return n ? sum / n : NaN;
}

function stdDev(values: number[]): number {
  const m = mean(values);
  if (!Number.isFinite(m)) return 0;
  const sq = values.filter(Number.isFinite).map((v) => (v - m) ** 2);
  return Math.sqrt(mean(sq));
}

export function forceCurveFromStroke(stroke: ForceCurveStroke): ForceCurve {
  const curve = new Array<number>(FORCE_POSITIONS).fill(0);
  for (const s of stroke.samples) {
    if (s.position >= 0 && s.position < FORCE_POSITIONS && Number.isFinite(s.force)) {
      curve[s.position] = s.force;
    }
  }
  return curve;
}

function emptySeries(): SeriesData {
  return { intervalSec: 1, t: [], distance: [], pace: [], spm: [], watts: [] };
}

/**
 * Tracks one rowing session from start to stop.
 *
 * Feed it every telemetry frame (`ingest`) and force curve (`ingestForceCurve`);
 * it keeps a downsampled series, per-stroke records, 500 m splits, running
 * averages and maxima with bounded memory, and produces a frozen
 * `SessionSnapshot` on `finish()`.
 *
 * The session clock starts with the first stroke (or a few metres of movement),
 * so data that starts mid-row or before the device reset is handled: totals are
 * counted relative to the values seen just before the start.
 */
export class SessionTracker {
  /** increments on every change, cheap for the UI to poll */
  version = 0;
  readonly source?: string;

  private frozen = false;
  private startMs: number | null = null;
  private lastFrameSec: number | null = null;

  private readonly distC = new ResettableCounter();
  private readonly strokeC = new ResettableCounter();
  private readonly kcalC = new ResettableCounter();
  private distOffset = 0;
  private strokeOffset = 0;
  private kcalOffset = 0;
  private firstMoveMs: number | null = null;
  private anchorDist: number | null = null;
  private anchorStrokes: number | null = null;
  private prevDistValue = 0;
  private prevStrokeValue = 0;
  private prevKcalValue = 0;

  // current values
  private distance = 0;
  private strokeCount = 0;
  private kcal = 0;
  private pace = 0;
  private spm = 0;
  private watts = 0;
  private strokeLength = 0;
  private lastMoveSec = 0;

  // power integral (time weighted average)
  private wIntegral = 0;
  private wTime = 0;
  private wIntegralAtMove = 0;
  private wTimeAtMove = 0;

  // splits
  private readonly splits: Split[] = [];
  private splitStartSec = 0;
  private splitStartStrokes = 0;
  private splitWIntegral = 0;
  private splitWTime = 0;
  private splitWIntegralAtMove = 0;
  private splitWTimeAtMove = 0;

  // series / strokes
  private series: SeriesData = emptySeries();
  private nextSampleSec = 0;
  private strokes: StrokeRecord[] = [];

  // extremes
  private maxWatts: Extreme | null = null;
  private maxSpm: Extreme | null = null;
  private bestPace: Extreme | null = null;
  private peakForce: Extreme | null = null;

  // force curves
  private lastCurveObject: ForceCurveStroke | null = null;
  private curve: ForceCurve | null = null;
  private previousCurve: ForceCurve | null = null;
  private readonly curveSums = new Array<number>(FORCE_POSITIONS).fill(0);
  private curveCount = 0;

  constructor(opts: { source?: string } = {}) {
    this.source = opts.source;
  }

  get started(): boolean {
    return this.startMs != null;
  }

  get isFrozen(): boolean {
    return this.frozen;
  }

  /** Session clock in seconds at the last frame */
  get elapsedSec(): number {
    return this.lastFrameSec ?? 0;
  }

  ingest(t: Telemetry, nowMs: number = t.timestampMs): void {
    if (this.frozen) return;

    const distValue = this.distC.update(t.distanceMeters);
    const strokeValue = this.strokeC.update(t.strokeCount);
    const kcalValue = this.kcalC.update(t.energyTotalKcal);

    if (this.startMs == null) {
      if (!this.tryStart(nowMs, distValue, strokeValue, kcalValue)) {
        this.prevDistValue = distValue;
        this.prevStrokeValue = strokeValue;
        this.prevKcalValue = kcalValue;
        return;
      }
    }
    const startMs = this.startMs!;

    const tSec = Math.max(0, (nowMs - startMs) / 1000);
    const prevSec = this.lastFrameSec ?? tSec;
    const prevDist = this.distance;
    const prevStrokes = this.strokeCount;

    this.distance = Math.max(0, distValue - this.distOffset);
    this.strokeCount = Math.max(0, strokeValue - this.strokeOffset);
    this.kcal = Math.max(0, kcalValue - this.kcalOffset);

    const pace = finiteOr(t.paceSecondsPer500m);
    this.pace = pace > 0 && pace < MAX_VALID_PACE_SEC ? pace : 0;
    this.spm = Math.max(0, finiteOr(t.strokeRateSpm));
    this.watts = Math.max(0, finiteOr(t.powerWatts));
    this.strokeLength = Math.max(0, finiteOr(t.strokeLengthMeters));

    const dt = Math.min(MAX_FRAME_GAP_SEC, Math.max(0, tSec - prevSec));
    this.wIntegral += this.watts * dt;
    this.wTime += dt;
    this.splitWIntegral += this.watts * dt;
    this.splitWTime += dt;

    if (this.distance > prevDist) {
      this.closeSplits(prevSec, prevDist, tSec);
      this.lastMoveSec = tSec;
      this.wIntegralAtMove = this.wIntegral;
      this.wTimeAtMove = this.wTime;
      this.splitWIntegralAtMove = this.splitWIntegral;
      this.splitWTimeAtMove = this.splitWTime;
    }

    this.updateStrokes(prevStrokes, tSec);
    this.updateExtremes(tSec);
    this.sampleSeries(tSec);

    this.lastFrameSec = tSec;
    this.version++;
  }

  ingestForceCurve(stroke: ForceCurveStroke | null | undefined): void {
    // SmartRow keeps re-emitting the last complete curve with every frame
    if (this.frozen || !stroke || stroke === this.lastCurveObject) return;
    this.lastCurveObject = stroke;
    if (!this.started || !stroke.isComplete) return;

    const curve = forceCurveFromStroke(stroke);
    this.previousCurve = this.curve;
    this.curve = curve;

    const peak = Math.max(...curve);
    if (peak >= MIN_CURVE_PEAK) {
      for (let i = 0; i < FORCE_POSITIONS; i++) this.curveSums[i]! += curve[i]!;
      this.curveCount++;
      if (!this.peakForce || peak > this.peakForce.value) {
        this.peakForce = { value: peak, tSec: this.elapsedSec, distanceM: this.distance };
      }
      // attribute the peak to the most recent stroke(s) still waiting for one
      for (let i = this.strokes.length - 1; i >= Math.max(0, this.strokes.length - 2); i--) {
        const rec = this.strokes[i]!;
        if (rec.peakForce == null) {
          rec.peakForce = peak;
          break;
        }
      }
    }
    this.version++;
  }

  /** Live values for the running session (a fresh object; cheap to build). */
  live(recentStrokes = RECENT_STROKES): LiveView {
    const elapsed = this.elapsedSec;
    const completed = this.splits.length;
    const fromM = completed * SPLIT_METERS;
    const splitMeters = Math.max(0, this.distance - fromM);
    const splitTime = Math.max(0, elapsed - this.splitStartSec);
    const currentSplit: CurrentSplit = {
      index: completed + 1,
      fromM,
      meters: splitMeters,
      timeSec: splitTime,
      paceSec: splitMeters >= 10 ? (splitTime / splitMeters) * SPLIT_METERS : 0,
    };
    return {
      version: this.version,
      started: this.started,
      elapsedSec: elapsed,
      distanceM: this.distance,
      strokes: this.strokeCount,
      paceSec: this.pace,
      spm: this.spm,
      watts: this.watts,
      strokeLengthM: this.strokeLength,
      kcal: this.kcal,
      avgWatts: this.wTime > 0 ? this.wIntegral / this.wTime : 0,
      avgPaceSec: this.distance >= 10 ? (elapsed / this.distance) * SPLIT_METERS : 0,
      avgSpm: elapsed >= 10 ? (this.strokeCount / elapsed) * 60 : 0,
      lastSplit: completed ? this.splits[completed - 1]! : null,
      currentSplit,
      completedSplits: completed,
      recentStrokes: this.strokes.slice(-recentStrokes),
      forceCurve: this.curve,
      previousForceCurve: this.previousCurve,
      maxWatts: this.maxWatts?.value ?? 0,
      maxSpm: this.maxSpm?.value ?? 0,
    };
  }

  /** Internal series (read-only use; arrays are reused) */
  getSeries(): SeriesData {
    return this.series;
  }

  getSplits(): readonly Split[] {
    return this.splits;
  }

  /** Stop ingesting and produce the frozen session result. */
  finish(): SessionSnapshot {
    this.frozen = true;
    this.version++;

    const endSec = this.lastMoveSec > 0 ? this.lastMoveSec : this.elapsedSec;
    const timeSec = endSec;
    const distanceM = this.distance;

    const splits = this.splits.map((s) => ({ ...s }));
    const lastBoundary = splits.length * SPLIT_METERS;
    const partialMeters = distanceM - lastBoundary;
    if (partialMeters >= 1 && endSec > this.splitStartSec) {
      const time = endSec - this.splitStartSec;
      const strokes = this.strokeCount - this.splitStartStrokes;
      splits.push({
        index: splits.length + 1,
        fromM: lastBoundary,
        toM: distanceM,
        timeSec: time,
        paceSec: (time / partialMeters) * SPLIT_METERS,
        spm: time > 0 ? (strokes / time) * 60 : 0,
        // like the totals, rest after the last movement doesn't count
        watts:
          this.splitWTimeAtMove > 0
            ? this.splitWIntegralAtMove / this.splitWTimeAtMove
            : this.splitWTime > 0
              ? this.splitWIntegral / this.splitWTime
              : 0,
        strokes,
        partial: true,
      });
    }
    const full = splits.filter((s) => !s.partial);
    const candidates = full.length ? full : splits;
    const fastestSplit = candidates.length
      ? candidates.reduce((a, b) => (b.paceSec < a.paceSec ? b : a))
      : null;
    const slowestSplit =
      full.length > 1 ? full.reduce((a, b) => (b.paceSec > a.paceSec ? b : a)) : null;

    const series = this.trimmedSeries(endSec);
    const movingSpm = series.spm.filter((v, i) => v > 0 && Number.isFinite(series.pace[i]!));

    const avgWatts =
      this.wTimeAtMove > 0
        ? this.wIntegralAtMove / this.wTimeAtMove
        : this.wTime > 0
          ? this.wIntegral / this.wTime
          : 0;

    return {
      startedAtMs: this.startMs ?? 0,
      endedAtMs: (this.startMs ?? 0) + endSec * 1000,
      source: this.source,
      totals: {
        timeSec,
        distanceM,
        strokes: this.strokeCount,
        kcal: this.kcal,
        avgPaceSec: distanceM > 0 ? (timeSec / distanceM) * SPLIT_METERS : 0,
        avgSpm: timeSec > 0 ? (this.strokeCount / timeSec) * 60 : 0,
        avgWatts,
      },
      splits,
      fastestSplit,
      slowestSplit,
      maxWatts: this.maxWatts,
      maxSpm: this.maxSpm,
      bestPace: this.bestPace,
      peakForce: this.peakForce,
      spmStdDev: stdDev(movingSpm),
      steady: findSteadyStretch(series),
      series,
      strokes: this.strokes.map((s) => ({ ...s })),
      avgForceCurve: this.curveCount
        ? this.curveSums.map((s) => Math.round((s / this.curveCount) * 10) / 10)
        : null,
      forceCurveCount: this.curveCount,
    };
  }

  private tryStart(nowMs: number, distValue: number, strokeValue: number, kcalValue: number) {
    if (this.anchorDist == null || this.anchorStrokes == null) {
      this.anchorDist = distValue;
      this.anchorStrokes = strokeValue;
    }
    // The first frames carry the device's old totals (or the parser's zero
    // defaults before the first full frame set): big jumps move the anchor
    const dDist = distValue - this.prevDistValue;
    const dStrokes = strokeValue - this.prevStrokeValue;
    if (dDist > MAX_START_JUMP_M || dStrokes > MAX_START_JUMP_STROKES) {
      this.anchorDist = distValue;
      this.anchorStrokes = strokeValue;
      this.firstMoveMs = null;
      return false;
    }
    if (distValue > this.anchorDist && this.firstMoveMs == null) this.firstMoveMs = nowMs;
    const strokeStarted = strokeValue > this.anchorStrokes;
    const distanceStarted = distValue - this.anchorDist >= START_DISTANCE_M;
    if (!strokeStarted && !distanceStarted) return false;

    const moveMs = this.firstMoveMs ?? nowMs;
    if (nowMs - moveMs > STALE_MOVE_MS) {
      // the early movement was coasting / a wake-up pull: start fresh at this frame
      this.startMs = nowMs;
      this.distOffset = this.prevDistValue;
      this.strokeOffset = this.prevStrokeValue;
    } else {
      this.startMs = moveMs;
      this.distOffset = this.anchorDist;
      this.strokeOffset = this.anchorStrokes;
    }
    this.kcalOffset = Math.min(this.prevKcalValue, kcalValue);
    this.lastFrameSec = 0;
    return true;
  }

  private closeSplits(prevSec: number, prevDist: number, tSec: number): void {
    while (this.distance >= (this.splits.length + 1) * SPLIT_METERS) {
      const boundary = (this.splits.length + 1) * SPLIT_METERS;
      const frac =
        this.distance > prevDist ? (boundary - prevDist) / (this.distance - prevDist) : 1;
      const tb = prevSec + Math.min(1, Math.max(0, frac)) * (tSec - prevSec);
      const time = Math.max(0.001, tb - this.splitStartSec);
      const strokes = this.strokeCount - this.splitStartStrokes;
      this.splits.push({
        index: this.splits.length + 1,
        fromM: boundary - SPLIT_METERS,
        toM: boundary,
        timeSec: time,
        paceSec: time,
        spm: (strokes / time) * 60,
        watts: this.splitWTime > 0 ? this.splitWIntegral / this.splitWTime : this.watts,
        strokes,
        partial: false,
      });
      this.splitStartSec = tb;
      this.splitStartStrokes = this.strokeCount;
      this.splitWIntegral = 0;
      this.splitWTime = 0;
    }
  }

  private updateStrokes(prevStrokes: number, tSec: number): void {
    if (this.strokeCount > prevStrokes) {
      this.strokes.push({
        n: this.strokeCount,
        tSec,
        distanceM: this.distance,
        spm: this.spm,
        watts: this.watts,
        paceSec: this.pace,
        lengthM: this.strokeLength,
        peakForce: null,
      });
      if (this.strokes.length > MAX_STROKES) {
        this.strokes = this.strokes.filter((_, i) => i % 2 === 1);
      }
      return;
    }
    // until the next stroke, keep the latest stroke's values current: SmartRow
    // updates power/rate/length for a stroke a few frames after the count
    const rec = this.strokes[this.strokes.length - 1];
    if (!rec) return;
    if (this.watts > 0) rec.watts = this.watts;
    if (this.spm > 0) rec.spm = this.spm;
    if (this.pace > 0) rec.paceSec = this.pace;
    if (this.strokeLength > 0) rec.lengthM = this.strokeLength;
  }

  private updateExtremes(tSec: number): void {
    const at = (value: number): Extreme => ({ value, tSec, distanceM: this.distance });
    if (this.watts > 0 && (!this.maxWatts || this.watts > this.maxWatts.value)) {
      this.maxWatts = at(this.watts);
    }
    if (this.spm > 0 && (!this.maxSpm || this.spm > this.maxSpm.value)) {
      this.maxSpm = at(this.spm);
    }
    if (this.pace > 0 && (!this.bestPace || this.pace < this.bestPace.value)) {
      this.bestPace = at(this.pace);
    }
  }

  private sampleSeries(tSec: number): void {
    const s = this.series;
    while (this.nextSampleSec <= tSec) {
      s.t.push(this.nextSampleSec);
      s.distance.push(this.distance);
      s.pace.push(this.pace > 0 ? this.pace : NaN);
      s.spm.push(this.spm);
      s.watts.push(this.watts);
      this.nextSampleSec += s.intervalSec;
      if (s.t.length > MAX_SERIES_SAMPLES) this.halveSeries();
    }
  }

  private halveSeries(): void {
    const s = this.series;
    const out = emptySeries();
    out.intervalSec = s.intervalSec * 2;
    for (let i = 0; i < s.t.length; i += 2) {
      const j = Math.min(i + 1, s.t.length - 1);
      out.t.push(s.t[i]!);
      out.distance.push(s.distance[j]!);
      const pace = mean([s.pace[i]!, s.pace[j]!]);
      out.pace.push(Number.isFinite(pace) ? pace : NaN);
      out.spm.push((s.spm[i]! + s.spm[j]!) / 2);
      out.watts.push((s.watts[i]! + s.watts[j]!) / 2);
    }
    this.series = out;
    this.nextSampleSec = out.t[out.t.length - 1]! + out.intervalSec;
  }

  private trimmedSeries(endSec: number): SeriesData {
    const s = this.series;
    let n = s.t.length;
    while (n > 0 && s.t[n - 1]! > endSec) n--;
    return {
      intervalSec: s.intervalSec,
      t: s.t.slice(0, n),
      distance: s.distance.slice(0, n),
      pace: s.pace.slice(0, n),
      spm: s.spm.slice(0, n),
      watts: s.watts.slice(0, n),
    };
  }
}

/**
 * Longest contiguous run of 5 s buckets whose mean pace stays within ±4 s of the
 * run's first bucket.
 */
export function findSteadyStretch(series: SeriesData): SteadyStretch | null {
  const per = Math.max(1, Math.round(STEADY_BUCKET_SEC / series.intervalSec));
  const buckets: { t: number; d0: number; d1: number; pace: number }[] = [];
  for (let i = 0; i < series.t.length; i += per) {
    const end = Math.min(series.t.length, i + per);
    buckets.push({
      t: series.t[i]!,
      d0: i > 0 ? series.distance[i - 1]! : series.distance[i]!,
      d1: series.distance[end - 1]!,
      pace: mean(series.pace.slice(i, end)),
    });
  }
  let best: { a: number; b: number } | null = null;
  for (let a = 0; a < buckets.length; a++) {
    const base = buckets[a]!.pace;
    if (!Number.isFinite(base)) continue;
    let b = a;
    while (
      b + 1 < buckets.length &&
      Number.isFinite(buckets[b + 1]!.pace) &&
      Math.abs(buckets[b + 1]!.pace - base) <= STEADY_TOLERANCE_SEC
    ) {
      b++;
    }
    if (b > a && (!best || b - a > best.b - best.a)) best = { a, b };
  }
  if (!best) return null;
  const bucketSec = per * series.intervalSec;
  const run = buckets.slice(best.a, best.b + 1);
  return {
    fromSec: run[0]!.t,
    toSec: run[run.length - 1]!.t + bucketSec,
    paceSec: mean(run.map((b) => b.pace)),
    meters: run[run.length - 1]!.d1 - run[0]!.d0,
    toleranceSec: STEADY_TOLERANCE_SEC,
  };
}
