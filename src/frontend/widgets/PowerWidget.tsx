import { memo } from "react";

import { Label, Panel } from "./Panel";
import { formatInt } from "../utils/format";

type Props = { watts: number; avgWatts: number; area?: string };

/** Current power (big) and the session average */
function PowerWidgetImpl({ watts, avgWatts, area }: Props) {
  return (
    <Panel area={area} className="flex flex-col justify-between px-3 py-2" testId="power-widget">
      <Label>Power</Label>
      <div
        className="num text-green leading-[0.9] font-bold"
        style={{ fontSize: "min(56cqh, 42cqw)" }}
        data-testid="power-now"
      >
        {formatInt(watts)}
        <span className="unit">W</span>
      </div>
      <div
        className="text-muted flex items-center gap-2"
        style={{ fontSize: "clamp(13px, min(13cqh, 9cqw), 30px)" }}
      >
        <i className="border-ink inline-block w-5 border-t-2 border-dashed opacity-80" />
        <span>avg</span>
        <span className="num text-ink" data-testid="power-avg">
          {formatInt(avgWatts)}
        </span>
        <span>W</span>
      </div>
    </Panel>
  );
}

const memoPowerWidget = memo(PowerWidgetImpl);
export { memoPowerWidget as PowerWidget };
