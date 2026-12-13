import { memo } from "react";

import type { Split } from "../session/types";
import {
  formatDelta,
  formatDuration,
  formatInt,
  formatOneDecimal,
  formatPace,
} from "../utils/format";

type Props = {
  splits: Split[];
  avgPaceSec: number;
  fastestIndex?: number | null;
  slowestIndex?: number | null;
  /** footer row with session totals */
  totals?: { timeSec: number; avgSpm: number; avgWatts: number };
  /** show only the last N rows (live use) */
  maxRows?: number;
  /** hide the "vs avg" bar column */
  compact?: boolean;
  title?: string;
  area?: string;
  className?: string;
};

function SplitsTableImpl({
  splits,
  avgPaceSec,
  fastestIndex,
  slowestIndex,
  totals,
  maxRows,
  compact = false,
  title = "500 m split",
  area,
  className = "",
}: Props) {
  const rows = maxRows ? splits.slice(-maxRows) : splits;
  const deltas = splits.map((s) => s.paceSec - avgPaceSec);
  const maxAbs = Math.max(1, ...deltas.filter((_, i) => !splits[i]!.partial).map(Math.abs));
  const full = splits.filter((s) => !s.partial);
  const spread =
    full.length > 1
      ? Math.max(...full.map((s) => s.paceSec)) - Math.min(...full.map((s) => s.paceSec))
      : 0;
  const th = "lbl px-2 py-2 text-[12px] font-semibold";

  return (
    <section
      className={`panel widget @container overflow-auto ${className}`}
      style={{ gridArea: area, containerType: "inline-size" }}
      data-testid="splits-table"
    >
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-line border-b">
            <th className={`${th} pl-3`} colSpan={compact ? 1 : 2}>
              {title}
            </th>
            <th className={`${th} text-right`}>Time</th>
            <th className={`${th} text-right`}>Pace</th>
            {!compact && (
              <th className={`${th} hidden text-center @[560px]:table-cell`}>vs avg pace</th>
            )}
            {!compact && <th className={`${th} text-right`}>SPM</th>}
            <th className={`${th} pr-3 text-right`}>W</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={7} className="text-muted px-3 py-3">
                No complete split yet
              </td>
            </tr>
          )}
          {rows.map((s) => {
            const delta = s.paceSec - avgPaceSec;
            const isFast = s.index === fastestIndex;
            const isSlow = s.index === slowestIndex;
            const barPct = (Math.min(Math.abs(delta), maxAbs) / maxAbs) * 46;
            return (
              <tr
                key={s.index}
                className="border-line border-b last:border-b-0"
                style={{
                  opacity: s.partial ? 0.7 : 1,
                  boxShadow: isFast
                    ? "inset 4px 0 0 var(--teal)"
                    : isSlow
                      ? "inset 4px 0 0 var(--red)"
                      : undefined,
                  background: isFast
                    ? "color-mix(in srgb, var(--teal) 9%, transparent)"
                    : undefined,
                }}
                data-testid="split-row"
              >
                <td className="num py-1.5 pr-1 pl-3 text-[clamp(14px,3.2cqw,22px)]">{s.index}</td>
                {!compact && (
                  <td className="num text-muted py-1.5 text-[clamp(13px,2.8cqw,20px)] whitespace-nowrap">
                    {s.fromM}–{s.toM}
                    {isFast && (
                      <span className="bg-teal text-on-accent ml-2 rounded px-1.5 py-0.5 align-middle text-[11px] font-bold tracking-wider">
                        FASTEST
                      </span>
                    )}
                    {isSlow && (
                      <span className="border-red text-red ml-2 rounded border px-1.5 py-0.5 align-middle text-[11px] font-bold tracking-wider">
                        SLOWEST
                      </span>
                    )}
                    {s.partial && (
                      <span className="border-line2 text-muted ml-2 rounded border px-1.5 py-0.5 align-middle text-[11px] font-bold tracking-wider">
                        {Math.round(s.toM - s.fromM)} M
                      </span>
                    )}
                  </td>
                )}
                <td className="num px-2 py-1.5 text-right text-[clamp(14px,3.2cqw,22px)]">
                  {formatDuration(s.timeSec)}
                </td>
                <td className="num text-orange px-2 py-1.5 text-right text-[clamp(15px,3.6cqw,26px)]">
                  {formatPace(s.paceSec)}
                </td>
                {!compact && (
                  <td
                    className="relative hidden px-2 py-1.5 @[560px]:table-cell"
                    style={{ minWidth: "28%" }}
                  >
                    <div className="relative h-6">
                      <span className="border-line2 absolute top-0 bottom-0 left-1/2 border-l border-dashed" />
                      <span
                        className="absolute top-1.5 bottom-1.5 rounded"
                        style={{
                          width: `${barPct}%`,
                          left: delta < 0 ? `${50 - barPct}%` : "50%",
                          background: delta < 0 ? "var(--teal)" : "var(--red)",
                          opacity: s.partial ? 0.45 : 0.9,
                        }}
                      />
                      <span
                        className="num absolute top-0 text-[13px] leading-6 whitespace-nowrap"
                        style={delta < 0 ? { left: "53%" } : { right: "53%" }}
                      >
                        {formatDelta(delta)}
                      </span>
                    </div>
                  </td>
                )}
                <td className="num text-blue px-2 py-1.5 text-right text-[clamp(14px,3.2cqw,22px)]">
                  {formatOneDecimal(s.spm)}
                </td>
                <td className="num text-green py-1.5 pr-3 pl-2 text-right text-[clamp(14px,3.2cqw,22px)]">
                  {formatInt(s.watts)}
                </td>
              </tr>
            );
          })}
        </tbody>
        {totals && (
          <tfoot>
            <tr className="border-line2 border-t">
              <td colSpan={2} className="text-muted py-2 pl-3 text-[15px]">
                Session avg
              </td>
              <td className="num px-2 py-2 text-right text-[18px]">
                {formatDuration(totals.timeSec)}
              </td>
              <td className="num text-orange px-2 py-2 text-right text-[18px]">
                {formatPace(avgPaceSec)}
              </td>
              {!compact && (
                <td className="text-muted hidden px-2 py-2 text-center text-[13px] @[560px]:table-cell">
                  {spread > 0 ? `fastest → slowest ${spread.toFixed(1)} s` : ""}
                </td>
              )}
              <td className="num px-2 py-2 text-right text-[18px]">
                {formatOneDecimal(totals.avgSpm)}
              </td>
              <td className="num py-2 pr-3 pl-2 text-right text-[18px]">
                {formatInt(totals.avgWatts)}
              </td>
            </tr>
          </tfoot>
        )}
      </table>
    </section>
  );
}

const memoSplitsTable = memo(SplitsTableImpl);
export { memoSplitsTable as SplitsTable };
