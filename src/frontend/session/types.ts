/** One completed (or, while it is the latest, still updating) stroke. */
export type StrokeRecord = {
  /** stroke number within the session (1-based) */
  n: number;
  /** session time (s) when the stroke count incremented */
  tSec: number;
  distanceM: number;
  spm: number;
  watts: number;
  /** s/500m, 0 when unknown */
  paceSec: number;
  lengthM: number;
  /** peak of the force curve attributed to this stroke, null if none arrived */
  peakForce: number | null;
};

/** A 500 m split. The last one of a snapshot may be partial (< 500 m). */
export type Split = {
  /** 1-based */
  index: number;
  fromM: number;
  toM: number;
  timeSec: number;
  /** s/500m */
  paceSec: number;
  spm: number;
  watts: number;
  strokes: number;
  partial: boolean;
};

/** Downsampled time series (1 Hz until it gets long, then coarser). */
export type SeriesData = {
  intervalSec: number;
  t: number[];
  distance: number[];
  /** s/500m; NaN while halted */
  pace: number[];
  spm: number[];
  watts: number[];
};

export type Extreme = {
  value: number;
  tSec: number;
  distanceM: number;
};

export type SteadyStretch = {
  fromSec: number;
  toSec: number;
  /** mean pace held during the stretch (s/500m) */
  paceSec: number;
  meters: number;
  /** the pace stayed within ± this many seconds */
  toleranceSec: number;
};

/** Normalised force curve: index = position, value = force. */
export type ForceCurve = number[];

export type CurrentSplit = {
  index: number;
  fromM: number;
  meters: number;
  timeSec: number;
  /** projected pace of the running split (s/500m), 0 when unknown */
  paceSec: number;
};

/** Cheap view of the running session, recreated whenever the UI polls. */
export type LiveView = {
  version: number;
  started: boolean;
  elapsedSec: number;
  distanceM: number;
  strokes: number;
  /** instantaneous values from the rower; 0 while halted */
  paceSec: number;
  spm: number;
  watts: number;
  strokeLengthM: number;
  kcal: number;
  avgWatts: number;
  avgPaceSec: number;
  avgSpm: number;
  lastSplit: Split | null;
  currentSplit: CurrentSplit;
  completedSplits: number;
  recentStrokes: StrokeRecord[];
  forceCurve: ForceCurve | null;
  previousForceCurve: ForceCurve | null;
  maxWatts: number;
  maxSpm: number;
};

export type SessionTotals = {
  timeSec: number;
  distanceM: number;
  strokes: number;
  kcal: number;
  avgPaceSec: number;
  avgSpm: number;
  avgWatts: number;
};

/** Frozen result of a session, produced on stop. */
export type SessionSnapshot = {
  startedAtMs: number;
  endedAtMs: number;
  source?: string;
  totals: SessionTotals;
  splits: Split[];
  fastestSplit: Split | null;
  slowestSplit: Split | null;
  maxWatts: Extreme | null;
  maxSpm: Extreme | null;
  bestPace: Extreme | null;
  peakForce: Extreme | null;
  spmStdDev: number;
  steady: SteadyStretch | null;
  series: SeriesData;
  strokes: StrokeRecord[];
  avgForceCurve: ForceCurve | null;
  forceCurveCount: number;
};
