import { useMemo } from "react";

import { buildHighlights } from "../session/highlights";
import type { SessionSnapshot } from "../session/types";
import { formatDate, formatTimeOfDay } from "../utils/format";
import { FinishGauge, HighlightCards, SplitsTable, TimelineChart } from "../widgets";
import { DownloadIcon, PlusIcon, SpinnerIcon } from "../widgets/icons";

type Props = {
  snapshot: SessionSnapshot;
  lapDistanceM: number;
  /** show the download button (recording was enabled and has data) */
  canDownload: boolean;
  /** clients / dongle are still being stopped */
  busy?: boolean;
  onDownload: () => void;
  onNewSession: () => void;
};

/**
 * Finish screen: the gauge frozen into a completed ring plus highlight cards on
 * the first screen; splits table and timeline charts below (scroll).
 */
export function FinishScreen({
  snapshot,
  lapDistanceM,
  canDownload,
  busy,
  onDownload,
  onNewSession,
}: Props) {
  const highlights = useMemo(() => buildHighlights(snapshot), [snapshot]);
  const { totals } = snapshot;
  const hasData = totals.distanceM > 0;
  const start = snapshot.startedAtMs;

  return (
    <div className="mx-auto w-full max-w-[1400px] select-none" data-testid="finish-screen">
      <div className="grid gap-3 p-3 sm:h-dvh sm:grid-cols-[minmax(0,0.75fr)_minmax(0,1fr)] portrait:sm:h-auto portrait:sm:grid-cols-1">
        <div className="panel @container flex aspect-square max-h-full min-h-0 w-full items-center justify-center sm:aspect-auto portrait:sm:aspect-square">
          {hasData ? (
            <FinishGauge
              snapshot={snapshot}
              highlights={highlights}
              lapDistanceM={lapDistanceM}
              className="h-full w-full p-2"
            />
          ) : (
            <p className="text-muted p-6 text-center">No rowing recorded in this session.</p>
          )}
        </div>
        <div className="flex min-h-0 min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <span className="kicker text-[13px]">Session complete</span>
            {start > 0 && (
              <span className="text-muted text-[13px]" data-testid="finish-date">
                {formatDate(start)} · {formatTimeOfDay(start)}–{formatTimeOfDay(snapshot.endedAtMs)}
              </span>
            )}
          </div>
          {highlights.length > 0 && (
            <HighlightCards
              highlights={highlights}
              series={snapshot.series}
              className="min-h-0 flex-1 auto-rows-[minmax(118px,1fr)]"
            />
          )}
          <div className="mt-auto flex flex-wrap gap-2 pt-1">
            {canDownload && (
              <button
                type="button"
                className="btn"
                onClick={onDownload}
                data-testid="download-button"
              >
                <DownloadIcon />
                Download recording (JSON)
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary ml-auto px-6"
              onClick={onNewSession}
              disabled={busy}
              data-testid="new-session-button"
            >
              {busy ? <SpinnerIcon /> : <PlusIcon />}
              New session
            </button>
          </div>
        </div>
      </div>

      {hasData && (
        <div className="flex flex-col gap-3 px-3 pb-6">
          <SplitsTable
            splits={snapshot.splits}
            avgPaceSec={totals.avgPaceSec}
            fastestIndex={snapshot.fastestSplit?.index}
            slowestIndex={snapshot.slowestSplit?.index}
            totals={{ timeSec: totals.timeSec, avgSpm: totals.avgSpm, avgWatts: totals.avgWatts }}
          />
          <TimelineChart
            className="h-[400px]"
            series={snapshot.series}
            splits={snapshot.splits}
            fastestSplitIndex={snapshot.fastestSplit?.index}
            averages={{ pace: totals.avgPaceSec, spm: totals.avgSpm, watts: totals.avgWatts }}
            showLegend
          />
        </div>
      )}
    </div>
  );
}
