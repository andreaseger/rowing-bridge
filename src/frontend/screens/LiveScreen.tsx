import { Fragment, type VNode } from "preact";

import type { AntUiStatus, RowerUiStatus } from "../bridge";
import { useMediaQuery } from "../hooks";
import type { LiveView, SeriesData, Split } from "../session/types";
import type { Targets } from "../settings";
import { formatInt, formatOneDecimal } from "../utils/format";
import {
  ForceCurveWidget,
  HoldToStop,
  LiveGauge,
  PaceWidget,
  PowerWidget,
  SplitsTable,
  StatTiles,
  StatusLights,
  StrokesWidget,
  TimelineChart,
} from "../widgets";

export type LiveLayout = "compact" | "portrait" | "large" | "portraitLarge";

export type LiveWidgetId = "strokes" | "power" | "pace" | "force" | "tiles" | "timeline" | "splits";

/**
 * Which widgets each layout shows (grid areas are defined in index.css).
 * Change these lists to pick different widgets per screen size.
 */
export const LAYOUT_WIDGETS: Record<LiveLayout, LiveWidgetId[]> = {
  compact: ["strokes", "power", "pace"],
  portrait: ["strokes", "power", "pace", "force"],
  large: ["strokes", "power", "pace", "force", "tiles", "timeline", "splits"],
  portraitLarge: ["strokes", "power", "pace", "force", "tiles", "timeline", "splits"],
};

export function useLiveLayout(): LiveLayout {
  const portrait = useMediaQuery("(max-aspect-ratio: 1/1)");
  const large = useMediaQuery("(min-width: 1000px) and (min-height: 640px)");
  const tallPortrait = useMediaQuery("(min-width: 600px) and (min-height: 1000px)");
  if (portrait) return tallPortrait ? "portraitLarge" : "portrait";
  return large ? "large" : "compact";
}

type Props = {
  view: LiveView | null;
  targets: Targets;
  lapDistanceM: number;
  /** live series / splits for the bigger layouts */
  series?: SeriesData | null;
  splits?: readonly Split[];
  status?: { rower: RowerUiStatus; ant: AntUiStatus; recording: boolean } | null;
  onStop?: () => void;
  layout?: LiveLayout;
};

const EMPTY_VIEW: LiveView = {
  version: 0,
  started: false,
  elapsedSec: 0,
  distanceM: 0,
  strokes: 0,
  paceSec: 0,
  spm: 0,
  watts: 0,
  strokeLengthM: 0,
  kcal: 0,
  avgWatts: 0,
  avgPaceSec: 0,
  avgSpm: 0,
  lastSplit: null,
  currentSplit: { index: 1, fromM: 0, meters: 0, timeSec: 0, paceSec: 0 },
  completedSplits: 0,
  recentStrokes: [],
  forceCurve: null,
  previousForceCurve: null,
  maxWatts: 0,
  maxSpm: 0,
};

/**
 * Full-viewport live screen: gauge on the left (top in portrait), widgets on
 * the right. No scrolling, no buttons apart from hold-to-stop.
 */
export function LiveScreen(props: Props) {
  const detected = useLiveLayout();
  const layout = props.layout ?? detected;
  const v = props.view ?? EMPTY_VIEW;
  const portrait = layout === "portrait" || layout === "portraitLarge";

  const widgets: Record<LiveWidgetId, () => VNode> = {
    strokes: () => (
      <StrokesWidget
        area="strokes"
        strokes={v.recentStrokes}
        avgWatts={v.avgWatts}
        targets={props.targets}
      />
    ),
    power: () => <PowerWidget area="power" watts={v.watts} avgWatts={v.avgWatts} />,
    pace: () => (
      <PaceWidget
        area="pace"
        lastSplit={v.lastSplit}
        currentSplit={v.currentSplit}
        avgPaceSec={v.avgPaceSec}
        targets={props.targets}
      />
    ),
    force: () => (
      <ForceCurveWidget area="force" current={v.forceCurve} previous={v.previousForceCurve} />
    ),
    tiles: () => (
      <StatTiles
        area="tiles"
        columns={6}
        tiles={[
          { label: "Strokes", value: formatInt(v.strokes) },
          {
            label: "Avg rate",
            value: formatOneDecimal(v.avgSpm),
            unit: "spm",
            color: "var(--blue)",
          },
          { label: "Length", value: v.strokeLengthM ? v.strokeLengthM.toFixed(2) : "–", unit: "m" },
          { label: "Energy", value: formatInt(v.kcal), unit: "kcal" },
          { label: "Max power", value: formatInt(v.maxWatts), unit: "W", color: "var(--green)" },
          { label: "Max rate", value: formatInt(v.maxSpm), unit: "spm", color: "var(--blue)" },
        ]}
      />
    ),
    timeline: () => (
      <TimelineChart
        area="timeline"
        title="Last 5 min"
        series={
          props.series ?? { intervalSec: 1, t: [], distance: [], pace: [], spm: [], watts: [] }
        }
        metrics={["pace", "watts"]}
        windowSec={300}
        averages={{ pace: v.avgPaceSec, watts: v.avgWatts }}
        version={v.version}
      />
    ),
    splits: () => (
      <SplitsTable
        area="splits"
        title="Splits"
        compact
        splits={[...(props.splits ?? [])]}
        avgPaceSec={v.avgPaceSec}
        maxRows={8}
      />
    ),
  };

  const controls = props.status && (
    <StatusLights
      rower={props.status.rower}
      ant={props.status.ant}
      recording={props.status.recording}
      className={portrait ? "flex-row! gap-4!" : "absolute top-[9px] left-[10px]"}
    />
  );
  const stop = props.onStop && (
    <HoldToStop onStop={props.onStop} className={portrait ? "" : "absolute bottom-2 left-[10px]"} />
  );

  return (
    <div className="live" data-layout={layout} data-testid="live-screen">
      <section className="live-gauge">
        <LiveGauge
          elapsedSec={v.elapsedSec}
          distanceM={v.distanceM}
          paceSec={v.paceSec}
          spm={v.spm}
          lapDistanceM={props.lapDistanceM}
          targets={props.targets}
        />
        {!portrait && controls}
        {!portrait && stop}
      </section>
      {portrait && (controls || stop) && (
        <div className="flex items-center justify-between px-3">
          {controls}
          {stop}
        </div>
      )}
      <section className="live-widgets">
        {LAYOUT_WIDGETS[layout].map((id) => (
          <Fragment key={id}>{widgets[id]()}</Fragment>
        ))}
      </section>
    </div>
  );
}
