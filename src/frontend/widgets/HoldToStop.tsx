import { useEffect, useRef, useState } from "react";

type Props = {
  onStop: () => void;
  holdMs?: number;
  className?: string;
};

const R = 26;
const CIRC = 2 * Math.PI * R;

/**
 * Stop button that must be held (default 1.5 s); a ring fills while holding.
 * A short tap does nothing, so a stray touch can't end the session.
 */
export function HoldToStop({ onStop, holdMs = 1500, className = "" }: Props) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onStopRef = useRef(onStop);
  onStopRef.current = onStop;

  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  };

  useEffect(() => cancel, []);

  const begin = (e: Event) => {
    e.preventDefault();
    if (timer.current) return;
    setHolding(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      setHolding(false);
      onStopRef.current();
    }, holdMs);
  };

  return (
    <div className={`flex flex-col items-center gap-0.5 ${className}`}>
      <button
        type="button"
        aria-label="Hold to stop the session"
        title="Hold to stop"
        className={`bg-panel h-[58px] w-[58px] touch-none rounded-full p-0 ${holding ? "holding" : ""}`}
        style={{ ["--hold-ms" as string]: `${holdMs}ms` }}
        onPointerDown={begin}
        onPointerUp={cancel}
        onPointerLeave={cancel}
        onPointerCancel={cancel}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !e.repeat) begin(e);
        }}
        onKeyUp={cancel}
        data-testid="hold-to-stop"
        data-holding={holding}
      >
        <svg width="58" height="58" viewBox="0 0 58 58" aria-hidden="true">
          <circle cx="29" cy="29" r={R} fill="none" stroke="var(--raised)" stroke-width="4" />
          <circle
            className="hold-ring"
            cx="29"
            cy="29"
            r={R}
            fill="none"
            stroke="var(--red)"
            stroke-width="4"
            stroke-dasharray={CIRC.toFixed(1)}
            stroke-dashoffset={holding ? 0 : CIRC.toFixed(1)}
            transform="rotate(-90 29 29)"
          />
          <rect x="21" y="21" width="16" height="16" rx="2.5" fill="var(--red)" />
        </svg>
      </button>
      <span className="text-muted text-[13px] font-semibold tracking-[0.12em]">HOLD</span>
    </div>
  );
}
