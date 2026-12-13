import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";

import { findSteadyStretch, SessionTracker, SPLIT_METERS } from "./tracker";
import type { SeriesData } from "./types";

import type { Telemetry } from "@/features";
import { mapSmartRowToTelemetry } from "@/features/smartrow/map";
import {
  INITIAL_VALUES,
  parseSmartRowEvent,
  type SmartRowValues,
} from "@/features/smartrow/parser";
import type { Recording } from "@/frontend/recorder";

const RECORDINGS = path.join(import.meta.dir, "../../tests/recordings");

/** Replays a raw recording through the SmartRow parser, like the BLE client does */
function replay(file: string, opts: { stopAtSec?: number } = {}) {
  const rec = JSON.parse(fs.readFileSync(path.join(RECORDINGS, file), "utf8")) as Recording;
  const tracker = new SessionTracker({ source: "smartrow" });
  let values: SmartRowValues = { ...INITIAL_VALUES, latest_force_curves: [] };
  let halted = true;
  let maxLiveVersion = 0;
  for (const it of rec.items) {
    if (opts.stopAtSec != null && it.t / 1000 > opts.stopAtSec) break;
    const d = String(it.d ?? "");
    if (!d) continue;
    if (d.startsWith("f")) halted = d.includes("!");
    if (!/[a-z]/i.test(d.charAt(0))) continue;
    values = parseSmartRowEvent(d, values, { halted, startMs: 0, nowMs: it.t });
    tracker.ingest(mapSmartRowToTelemetry(values, rec.started_ms + it.t));
    if (values.current_force_curve?.isComplete)
      tracker.ingestForceCurve(values.current_force_curve);
    maxLiveVersion = tracker.version;
  }
  return { tracker, rec, maxLiveVersion };
}

function frame(partial: Partial<Telemetry> & { timestampMs: number }): Telemetry {
  return { strokeRateSpm: 0, strokeCount: 0, ...partial };
}

describe("SessionTracker with a real SmartRow recording (starts at 0 m)", () => {
  const { tracker } = replay("smartrow-raw-2025-10-06T11-26-32-060Z.json");
  const snap = tracker.finish();

  test("totals", () => {
    expect(snap.totals.distanceM).toBe(2540);
    expect(snap.totals.strokes).toBe(255);
    expect(snap.totals.kcal).toBe(122);
    // clock runs from the first stroke to the last metre (~12:26 incl. the pre-stroke frames)
    expect(snap.totals.timeSec).toBeGreaterThan(735);
    expect(snap.totals.timeSec).toBeLessThan(750);
    expect(snap.totals.avgPaceSec).toBeCloseTo((snap.totals.timeSec / 2540) * 500, 5);
    expect(snap.totals.avgSpm).toBeGreaterThan(20);
    expect(snap.totals.avgSpm).toBeLessThan(21.5);
    // device reported 111.7 W average
    expect(snap.totals.avgWatts).toBeGreaterThan(100);
    expect(snap.totals.avgWatts).toBeLessThan(120);
  });

  test("500 m splits incl. the partial last one", () => {
    expect(snap.splits.map((s) => s.fromM)).toEqual([0, 500, 1000, 1500, 2000, 2500]);
    expect(snap.splits.slice(0, 5).every((s) => !s.partial)).toBe(true);
    const last = snap.splits[5]!;
    expect(last.partial).toBe(true);
    expect(last.toM - last.fromM).toBe(40);
    const sumTime = snap.splits.reduce((a, s) => a + s.timeSec, 0);
    expect(sumTime).toBeCloseTo(snap.totals.timeSec, 0);
    const sumStrokes = snap.splits.reduce((a, s) => a + s.strokes, 0);
    expect(sumStrokes).toBe(255);
    // the first split was the fast one (2:10.5 in the reference analysis)
    expect(snap.fastestSplit?.index).toBe(1);
    expect(snap.fastestSplit!.paceSec).toBeGreaterThan(125);
    expect(snap.fastestSplit!.paceSec).toBeLessThan(135);
    expect(snap.slowestSplit?.index).toBe(5);
    for (const s of snap.splits.filter((x) => !x.partial)) {
      expect(s.paceSec).toBeCloseTo(s.timeSec, 5);
      expect(s.spm).toBeGreaterThan(17);
      expect(s.spm).toBeLessThan(25);
      expect(s.watts).toBeGreaterThan(80);
    }
  });

  test("maxima and steady stretch", () => {
    expect(snap.maxWatts?.value).toBe(279);
    expect(snap.maxSpm?.value).toBe(28);
    expect(snap.peakForce?.value).toBe(51);
    expect(snap.bestPace!.value).toBeLessThan(110);
    expect(snap.steady).not.toBeNull();
    expect(snap.steady!.toSec - snap.steady!.fromSec).toBeGreaterThanOrEqual(60);
    expect(snap.spmStdDev).toBeGreaterThan(0.5);
    expect(snap.spmStdDev).toBeLessThan(4);
  });

  test("1 Hz series and per-stroke records", () => {
    const s = snap.series;
    expect(s.intervalSec).toBe(1);
    expect(s.t.length).toBeGreaterThan(730);
    expect(s.t[1]! - s.t[0]!).toBe(1);
    expect(s.distance[s.distance.length - 1]).toBeLessThanOrEqual(2540);
    // halted samples have no pace
    expect(s.pace.some((p) => Number.isNaN(p))).toBe(true);
    expect(snap.strokes.length).toBe(255);
    expect(snap.strokes[0]!.n).toBe(1);
    expect(snap.strokes.filter((st) => st.watts > 0).length).toBeGreaterThan(240);
    expect(snap.strokes.filter((st) => st.peakForce != null).length).toBeGreaterThan(200);
  });

  test("average force curve is deduplicated per stroke", () => {
    expect(snap.forceCurveCount).toBeGreaterThan(200);
    expect(snap.forceCurveCount).toBeLessThanOrEqual(260);
    expect(snap.avgForceCurve).toHaveLength(24);
    expect(Math.max(...snap.avgForceCurve!)).toBeGreaterThan(20);
  });

  test("frozen after finish", () => {
    const v = tracker.version;
    tracker.ingest(frame({ timestampMs: Date.now(), distanceMeters: 9999, strokeCount: 999 }));
    expect(tracker.version).toBe(v);
  });
});

describe("SessionTracker with a recording that starts mid-row", () => {
  // starts at 90 m / 9 strokes with the rower already halted
  const { tracker } = replay("smartrow-raw-2025-10-08T19-53-01-102Z.json");
  const snap = tracker.finish();

  test("counts relative to the start", () => {
    expect(snap.totals.distanceM).toBeGreaterThan(2420);
    expect(snap.totals.distanceM).toBeLessThanOrEqual(2522 - 90);
    expect(snap.totals.strokes).toBe(263 - 9);
    expect(snap.splits[0]!.fromM).toBe(0);
    expect(snap.splits.length).toBe(5);
    expect(snap.totals.timeSec).toBeGreaterThan(600);
  });
});

describe("SessionTracker live view", () => {
  test("running values half way through", () => {
    const { tracker } = replay("smartrow-raw-2025-10-06T11-26-32-060Z.json", { stopAtSec: 400 });
    const live = tracker.live();
    expect(live.started).toBe(true);
    expect(live.distanceM).toBeGreaterThan(1000);
    expect(live.completedSplits).toBe(Math.floor(live.distanceM / SPLIT_METERS));
    expect(live.lastSplit?.index).toBe(live.completedSplits);
    expect(live.currentSplit.index).toBe(live.completedSplits + 1);
    expect(live.recentStrokes).toHaveLength(30);
    expect(live.recentStrokes[29]!.n).toBe(live.strokes);
    expect(live.avgWatts).toBeGreaterThan(80);
    expect(live.avgPaceSec).toBeGreaterThan(120);
    expect(live.forceCurve).toHaveLength(24);
    expect(live.previousForceCurve).toHaveLength(24);
  });

  test("not started before the first stroke", () => {
    const t = new SessionTracker();
    t.ingest(frame({ timestampMs: 1000, distanceMeters: 0, strokeCount: 0 }));
    t.ingest(frame({ timestampMs: 2000, distanceMeters: 0, strokeCount: 0 }));
    expect(t.started).toBe(false);
    expect(t.live().elapsedSec).toBe(0);
  });
});

describe("SessionTracker edge cases", () => {
  test("device reset mid-session keeps the counted distance", () => {
    const t = new SessionTracker();
    t.ingest(frame({ timestampMs: 0, distanceMeters: 0, strokeCount: 0 }));
    t.ingest(
      frame({ timestampMs: 1000, distanceMeters: 4, strokeCount: 1, paceSecondsPer500m: 120 }),
    );
    t.ingest(frame({ timestampMs: 10000, distanceMeters: 40, strokeCount: 4 }));
    t.ingest(frame({ timestampMs: 11000, distanceMeters: 2, strokeCount: 1 }));
    t.ingest(frame({ timestampMs: 12000, distanceMeters: 6, strokeCount: 2 }));
    const live = t.live();
    expect(live.distanceM).toBe(46);
    expect(live.strokes).toBe(6);
  });

  test("a small dip in device counters is jitter, not a reset", () => {
    const t = new SessionTracker();
    t.ingest(frame({ timestampMs: 0, distanceMeters: 0, strokeCount: 0 }));
    t.ingest(
      frame({ timestampMs: 1000, distanceMeters: 4, strokeCount: 1, paceSecondsPer500m: 120 }),
    );
    t.ingest(frame({ timestampMs: 10000, distanceMeters: 40, strokeCount: 4 }));
    t.ingest(frame({ timestampMs: 11000, distanceMeters: 39, strokeCount: 4 }));
    t.ingest(frame({ timestampMs: 12000, distanceMeters: 44, strokeCount: 5 }));
    const live = t.live();
    expect(live.distanceM).toBe(44);
    expect(live.strokes).toBe(5);
  });

  test("stale pre-start distance (coasting, wake-up pull) is not counted", () => {
    const t = new SessionTracker();
    t.ingest(frame({ timestampMs: 0, distanceMeters: 300, strokeCount: 30 }));
    t.ingest(frame({ timestampMs: 500, distanceMeters: 301, strokeCount: 30 }));
    t.ingest(frame({ timestampMs: 60000, distanceMeters: 301, strokeCount: 30 }));
    t.ingest(frame({ timestampMs: 61000, distanceMeters: 305, strokeCount: 31 }));
    expect(t.started).toBe(true);
    const live = t.live();
    expect(live.distanceM).toBe(4);
    expect(live.strokes).toBe(1);
    expect(live.elapsedSec).toBe(0);
  });

  test("resting before stop does not dilute the partial split's power", () => {
    const t = new SessionTracker();
    t.ingest(frame({ timestampMs: 0, distanceMeters: 0, strokeCount: 0 }));
    // 600 m at 150 W in 150 s, then 60 s of rest before the stop
    for (let s = 1; s <= 150; s++) {
      t.ingest(
        frame({
          timestampMs: s * 1000,
          distanceMeters: s * 4,
          strokeCount: Math.floor(s / 3),
          strokeRateSpm: 20,
          paceSecondsPer500m: 125,
          powerWatts: 150,
        }),
      );
    }
    for (let s = 151; s <= 210; s++) {
      t.ingest(frame({ timestampMs: s * 1000, distanceMeters: 600, strokeCount: 50 }));
    }
    const snap = t.finish();
    expect(snap.totals.timeSec).toBe(149);
    expect(snap.totals.avgWatts).toBeCloseTo(150, 5);
    const partial = snap.splits[1]!;
    expect(partial.partial).toBe(true);
    expect(partial.watts).toBeCloseTo(150, 5);
  });

  test("long sessions stay bounded", () => {
    const t = new SessionTracker();
    t.ingest(frame({ timestampMs: 0, distanceMeters: 0, strokeCount: 0 }));
    // 6 hours at 1 frame/s, 20 spm
    for (let s = 1; s <= 6 * 3600; s++) {
      t.ingest(
        frame({
          timestampMs: s * 1000,
          distanceMeters: s * 3.5,
          strokeCount: Math.floor(s / 3),
          strokeRateSpm: 20,
          paceSecondsPer500m: 143,
          powerWatts: 120,
        }),
      );
    }
    const series = t.getSeries();
    expect(series.t.length).toBeLessThanOrEqual(14_401);
    expect(series.intervalSec).toBe(2);
    const snap = t.finish();
    expect(snap.totals.distanceM).toBeCloseTo(6 * 3600 * 3.5, 0);
    expect(snap.splits.length).toBe(Math.ceil((6 * 3600 * 3.5) / 500));
    expect(snap.totals.avgWatts).toBeCloseTo(120, 5);
    expect(snap.steady!.toSec - snap.steady!.fromSec).toBeGreaterThan(6 * 3600 - 20);
  });
});

describe("findSteadyStretch", () => {
  test("returns null for no moving data", () => {
    const s: SeriesData = {
      intervalSec: 1,
      t: [0, 1, 2],
      distance: [0, 0, 0],
      pace: [NaN, NaN, NaN],
      spm: [0, 0, 0],
      watts: [0, 0, 0],
    };
    expect(findSteadyStretch(s)).toBeNull();
  });
});
