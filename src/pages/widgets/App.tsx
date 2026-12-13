import type { ComponentChildren } from "preact";
import { useMemo } from "react";

import { buildShowcaseData } from "./data";

import { LiveScreen } from "@/frontend/screens/LiveScreen";
import { DEFAULT_SETTINGS } from "@/frontend/settings";
import { formatDuration, formatInt, formatOneDecimal } from "@/frontend/utils/format";
import {
  FinishGauge,
  ForceCurveWidget,
  HighlightCards,
  SplitsTable,
  StatTiles,
  TimelineChart,
  type Tile,
} from "@/frontend/widgets";

/** session time (s) for the live snapshot */
const LIVE_AT_SEC = 9.5 * 60;
const SHORT_SESSION_SEC = 30;
/** right half of a 915×412 landscape phone, minus padding */
const W = 440;
const HALF = 190;
const FULL = 390;

const LAP_M = DEFAULT_SETTINGS.lapDistanceMeters;
const targets = DEFAULT_SETTINGS.targets;

function Card(props: {
  title: string;
  note?: string;
  width?: number;
  height: number;
  children: ComponentChildren;
}) {
  const width = props.width ?? W;
  return (
    <figure className="m-0 flex flex-col gap-1.5" style={{ width }}>
      <figcaption className="flex items-baseline gap-2">
        <span className="text-ink text-[14px] font-semibold">{props.title}</span>
        <span className="text-dim num ml-auto text-[12px]">
          {width}×{props.height}
        </span>
      </figcaption>
      {props.note && <p className="text-muted m-0 text-[12px] leading-snug">{props.note}</p>}
      <div
        className="grid"
        style={{
          width,
          height: props.height,
          gridTemplate: "minmax(0, 1fr) / minmax(0, 1fr)",
        }}
      >
        {props.children}
      </div>
    </figure>
  );
}

function Section(props: { title: string; note: string; children: ComponentChildren }) {
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="kicker m-0 text-[15px]">{props.title}</h2>
        <p className="text-muted m-0 mt-1 text-[13px]">{props.note}</p>
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-6">{props.children}</div>
    </section>
  );
}

/**
 * Dev page: every widget fed with a real recording (SmartRow parser →
 * SessionTracker), at roughly the size it would get on a landscape phone.
 */
export function WidgetShowcase() {
  const d = useMemo(() => buildShowcaseData(LIVE_AT_SEC, SHORT_SESSION_SEC), []);
  const v = d.live;
  const snap = d.snapshot;
  const tiles: Tile[] = [
    { label: "Strokes", value: formatInt(v.strokes) },
    { label: "Avg rate", value: formatOneDecimal(v.avgSpm), unit: "spm", color: "var(--blue)" },
    { label: "Length", value: v.strokeLengthM ? v.strokeLengthM.toFixed(2) : "–", unit: "m" },
    { label: "Energy", value: formatInt(v.kcal), unit: "kcal" },
    { label: "Max power", value: formatInt(v.maxWatts), unit: "W", color: "var(--green)" },
    { label: "Max rate", value: formatInt(v.maxSpm), unit: "spm", color: "var(--blue)" },
  ];

  return (
    <main className="text-ink mx-auto flex max-w-[960px] flex-col gap-8 p-[10px] pb-10 select-none">
      <header>
        <h1 className="m-0 text-[22px] font-bold">Widget showcase</h1>
        <p className="text-muted m-0 mt-1 text-[13px]">
          {d.name} replayed through the SmartRow parser and SessionTracker. Live data at{" "}
          {formatDuration(v.elapsedSec)} ({formatInt(v.distanceM)} m), finish data for the whole
          session ({formatInt(snap.totals.distanceM)} m). Cards are sized like the right half of a
          915×412 landscape phone ({W}×{HALF} half height, {W}×{FULL} full height).
        </p>
      </header>

      <Section
        title="On the live screen now"
        note="Phone landscape (compact layout): LiveGauge, StatusLights and HoldToStop on the left; StrokesWidget, PowerWidget and PaceWidget on the right."
      >
        <Card title="Live screen, 915×412 (compact layout)" width={915} height={412}>
          <div className="showcase-live">
            <LiveScreen
              view={v}
              targets={targets}
              lapDistanceM={LAP_M}
              series={d.series}
              splits={d.splits}
              status={{ rower: "connected", ant: "broadcasting", recording: true }}
              onStop={() => {}}
              layout="compact"
            />
          </div>
        </Card>
      </Section>

      <Section
        title="Available, not shown"
        note="Not on the phone live screen. ForceCurve also appears in portrait; StatTiles, TimelineChart and SplitsTable only on large tablet/desktop layouts."
      >
        <Card title="ForceCurveWidget" note="Current stroke vs previous stroke." height={HALF}>
          <ForceCurveWidget current={v.forceCurve} previous={v.previousForceCurve} />
        </Card>
        <Card
          title="ForceCurveWidget + reference"
          note="With the session average curve so far as reference."
          height={HALF}
        >
          <ForceCurveWidget
            current={v.forceCurve}
            previous={v.previousForceCurve}
            reference={d.liveAvgCurve}
            referenceLabel="Avg"
          />
        </Card>
        <Card title="TimelineChart, last 5 min" note="Pace + power, live window." height={HALF}>
          <TimelineChart
            title="Last 5 min"
            series={d.series}
            metrics={["pace", "watts"]}
            windowSec={300}
            averages={{ pace: v.avgPaceSec, watts: v.avgWatts }}
            version={v.version}
          />
        </Card>
        <Card title="TimelineChart, pace + rate" note="Whole session so far." height={HALF}>
          <TimelineChart
            title="Session"
            series={d.series}
            metrics={["pace", "spm"]}
            averages={{ pace: v.avgPaceSec, spm: v.avgSpm }}
            version={v.version}
          />
        </Card>
        <Card title="StatTiles, 3 columns" note="Same tiles in two rows." height={HALF}>
          <StatTiles tiles={tiles} columns={3} />
        </Card>
        <Card title="SplitsTable, compact, 4 rows" note="Half height." height={HALF}>
          <SplitsTable
            title="Splits"
            compact
            splits={d.splits}
            avgPaceSec={v.avgPaceSec}
            maxRows={4}
          />
        </Card>
        <Card title="ForceCurveWidget, full height" note="Current vs previous." height={FULL}>
          <ForceCurveWidget current={v.forceCurve} previous={v.previousForceCurve} />
        </Card>
        <Card
          title="SplitsTable, compact"
          note="Live variant (last 8 splits, no bar column), full height."
          height={FULL}
        >
          <SplitsTable
            title="Splits"
            compact
            splits={d.splits}
            avgPaceSec={v.avgPaceSec}
            maxRows={8}
          />
        </Card>
        <Card
          title="TimelineChart, all metrics"
          note="Pace, rate and power, last 5 min, full height."
          height={FULL}
        >
          <TimelineChart
            title="Last 5 min"
            series={d.series}
            metrics={["pace", "spm", "watts"]}
            windowSec={300}
            averages={{ pace: v.avgPaceSec, spm: v.avgSpm, watts: v.avgWatts }}
            version={v.version}
          />
        </Card>
        <Card title="StatTiles, 6 columns" note="As on the large layout's tiles strip." height={96}>
          <StatTiles tiles={tiles} columns={6} />
        </Card>
      </Section>

      <Section
        title="Available, not shown: finish screen widgets"
        note="Used on the finish screen only; shown with the finished session."
      >
        <Card title="FinishGauge" note="Whole session." height={FULL}>
          <div className="panel @container flex min-h-0 items-center justify-center">
            <FinishGauge
              snapshot={snap}
              highlights={d.highlights}
              lapDistanceM={LAP_M}
              className="h-full w-full p-2"
            />
          </div>
        </Card>
        <Card
          title={`FinishGauge – short session (~${SHORT_SESSION_SEC} s)`}
          note={`Only the first ${SHORT_SESSION_SEC} s of rowing (${formatInt(d.shortSnapshot.totals.distanceM)} m), to check the highlight badge placement.`}
          height={FULL}
        >
          <div className="panel @container flex min-h-0 items-center justify-center">
            <FinishGauge
              snapshot={d.shortSnapshot}
              highlights={d.shortHighlights}
              lapDistanceM={LAP_M}
              className="h-full w-full p-2"
            />
          </div>
        </Card>
        <Card title="HighlightCards" note="Highlights with sparklines." height={FULL}>
          <HighlightCards
            highlights={d.highlights}
            series={snap.series}
            className="min-h-0 auto-rows-[minmax(0,1fr)]"
          />
        </Card>
        <Card title="SplitsTable, finish" note="All splits, vs-avg bars and totals." height={FULL}>
          <SplitsTable
            splits={snap.splits}
            avgPaceSec={snap.totals.avgPaceSec}
            fastestIndex={snap.fastestSplit?.index}
            slowestIndex={snap.slowestSplit?.index}
            totals={{
              timeSec: snap.totals.timeSec,
              avgSpm: snap.totals.avgSpm,
              avgWatts: snap.totals.avgWatts,
            }}
          />
        </Card>
        <Card
          title="TimelineChart, finish"
          note="With split boundaries and the big averages legend."
          width={W * 2 + 20}
          height={FULL}
        >
          <TimelineChart
            series={snap.series}
            splits={snap.splits}
            fastestSplitIndex={snap.fastestSplit?.index}
            averages={{
              pace: snap.totals.avgPaceSec,
              spm: snap.totals.avgSpm,
              watts: snap.totals.avgWatts,
            }}
            showLegend
          />
        </Card>
      </Section>
    </main>
  );
}
