import { mapSmartRowToTelemetry } from "@/features/smartrow/map";
import {
  INITIAL_VALUES,
  parseSmartRowEvent,
  type SmartRowValues,
} from "@/features/smartrow/parser";
import type { Recording } from "@/frontend/recorder";
import { buildHighlights, type Highlight } from "@/frontend/session/highlights";
import { SessionTracker } from "@/frontend/session/tracker";
import type { LiveView, SeriesData, SessionSnapshot, Split } from "@/frontend/session/types";

const RECORDINGS = import.meta.glob<Recording>(
  "../../tests/recordings/smartrow-raw-2025-10-06*.json",
  { import: "default", eager: true },
);

/** Runs a raw recording through the SmartRow parser into a SessionTracker (like the BLE client) */
function replay(rec: Recording, stopAtSec = Infinity): SessionTracker {
  const tracker = new SessionTracker({ source: "smartrow" });
  let values: SmartRowValues = { ...INITIAL_VALUES, latest_force_curves: [] };
  let halted = true;
  for (const it of rec.items) {
    if (tracker.started && tracker.elapsedSec > stopAtSec) break;
    const d = String(it.d ?? "");
    if (!d) continue;
    if (d.startsWith("f")) halted = d.includes("!");
    if (!/[a-z]/i.test(d.charAt(0))) continue;
    values = parseSmartRowEvent(d, values, { halted, startMs: 0, nowMs: it.t });
    tracker.ingest(mapSmartRowToTelemetry(values, rec.started_ms + it.t));
    tracker.ingestForceCurve(values.current_force_curve);
  }
  return tracker;
}

export type ShowcaseData = {
  name: string;
  live: LiveView;
  series: SeriesData;
  splits: Split[];
  /** average force curve over the first part of the session (as the live view would know it) */
  liveAvgCurve: SessionSnapshot["avgForceCurve"];
  snapshot: SessionSnapshot;
  highlights: Highlight[];
  shortSnapshot: SessionSnapshot;
  shortHighlights: Highlight[];
};

export function buildShowcaseData(liveAtSec: number, shortSec: number): ShowcaseData {
  const [path, rec] = Object.entries(RECORDINGS)[0]!;

  const running = replay(rec, liveAtSec);
  const live = running.live();
  const splits = [...running.getSplits()];
  const liveSnap = running.finish();

  const snapshot = replay(rec).finish();
  const shortSnapshot = replay(rec, shortSec).finish();

  return {
    name: path.split("/").pop()!,
    live,
    series: liveSnap.series,
    splits,
    liveAvgCurve: liveSnap.avgForceCurve,
    snapshot,
    highlights: buildHighlights(snapshot),
    shortSnapshot,
    shortHighlights: buildHighlights(shortSnapshot),
  };
}
