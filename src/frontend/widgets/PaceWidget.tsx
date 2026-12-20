import { memo } from "react";

import { Label, Panel } from "./Panel";
import type { CurrentSplit, Split } from "../session/types";
import type { Targets } from "../settings";
import { formatDelta, formatPace } from "../utils/format";

type Props = {
  lastSplit: Split | null;
  currentSplit: CurrentSplit;
  avgPaceSec: number;
  targets: Targets;
  area?: string;
};

/** Last 500 m split pace and the overall average pace (± target) */
function PaceWidgetImpl({ lastSplit, currentSplit, avgPaceSec, targets, area }: Props) {
  const splitPace = lastSplit ? lastSplit.paceSec : currentSplit.paceSec;
  const splitNote = lastSplit ? `#${lastSplit.index}` : "running";
  const target = targets.pace.enabled ? targets.pace.seconds : null;
  const delta = target != null && avgPaceSec > 0 ? avgPaceSec - target : null;
  const valueStyle = { fontSize: "min(25cqh, 34cqw)" };
  const noteStyle = { fontSize: "clamp(11px, min(8cqh, 6.5cqw), 22px)" };

  return (
    <Panel area={area} className="flex flex-col justify-between px-3 py-2" testId="pace-widget">
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <Label>Last 500 m</Label>
          <span className="text-muted" style={noteStyle}>
            {splitNote}
          </span>
        </div>
        <div className="num text-orange leading-none" style={valueStyle} data-testid="pace-split">
          {formatPace(splitPace)}
        </div>
      </div>
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <Label>Avg pace</Label>
          {delta != null && (
            <span
              className="num"
              style={{ ...noteStyle, color: delta <= 0 ? "var(--green)" : "var(--red)" }}
              data-testid="pace-delta"
            >
              {formatDelta(delta)}
            </span>
          )}
        </div>
        <div className="num text-ink leading-none" style={valueStyle} data-testid="pace-avg">
          {formatPace(avgPaceSec)}
        </div>
        {target != null && (
          <div className="text-muted" style={noteStyle}>
            target <span className="num">{formatPace(target, 0)}</span>
          </div>
        )}
      </div>
    </Panel>
  );
}

const memoPaceWidget = memo(PaceWidgetImpl);
export { memoPaceWidget as PaceWidget };
