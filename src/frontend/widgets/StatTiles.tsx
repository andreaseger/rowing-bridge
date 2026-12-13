import { memo } from "react";

export type Tile = {
  label: string;
  value: string;
  unit?: string;
  /** CSS colour of the small marker bar */
  color?: string;
};

type Props = {
  tiles: Tile[];
  /** grid columns; default auto-fit */
  columns?: number;
  area?: string;
  className?: string;
};

/** Grid of small labelled numbers */
function StatTilesImpl({ tiles, columns, area, className = "" }: Props) {
  return (
    <div
      className={`grid min-h-0 gap-2 ${className}`}
      style={{
        gridArea: area,
        gridTemplateColumns: columns
          ? `repeat(${columns}, minmax(0, 1fr))`
          : "repeat(auto-fit, minmax(120px, 1fr))",
      }}
      data-testid="stat-tiles"
    >
      {tiles.map((t) => (
        <div
          key={t.label}
          className="panel widget flex min-h-[56px] flex-col justify-center px-3 py-1.5"
        >
          <span className="lbl flex items-center gap-1.5 text-[clamp(10px,min(14cqh,8cqw),15px)]">
            {t.color && (
              <i className="inline-block h-3 w-[3px] rounded-sm" style={{ background: t.color }} />
            )}
            {t.label}
          </span>
          <span
            className="num leading-tight"
            style={{ fontSize: "clamp(18px, min(44cqh, 30cqw), 56px)" }}
          >
            {t.value}
            {t.unit && <span className="unit">{t.unit}</span>}
          </span>
        </div>
      ))}
    </div>
  );
}

const memoStatTiles = memo(StatTilesImpl);
export { memoStatTiles as StatTiles };
