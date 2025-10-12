import Denque from "denque";
import React, { useCallback, useRef, useState } from "react";

import { ReplayPlayer } from "./player";
import { getDropzoneMessage } from "./ui_utils";

import type { UnifiedTelemetry } from "@/features/common";
import type { ForceCurveStroke } from "@/features/smartrow/force-curve";
import CircularDistanceGauge from "@/frontend/components/CircularDistanceGauge";
import ForceCurveChart from "@/frontend/components/ForceCurveChart";
import { TelemetryChart } from "@/frontend/components/TelemetryChart";
import TelemetryPanel from "@/frontend/components/TelemetryPanel";
import ThemeToggle from "@/frontend/components/ThemeToggle";

export function ReplayPage() {
  const playerRef = useRef<ReplayPlayer | null>(null);
  const [telemetry, setTelemetry] = useState<UnifiedTelemetry | null>(null);
  const [currentStroke, setCurrentStroke] = useState<ForceCurveStroke | null>(null);
  const [previousStroke, setPreviousStroke] = useState<ForceCurveStroke | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [positionMs, setPositionMs] = useState(0);
  const [telemetryStream, setTelemetryStream] = useState<Denque<UnifiedTelemetry>>(
    new Denque<UnifiedTelemetry>([], { capacity: 2500 }),
  );

  const ensurePlayer = useCallback(() => {
    if (!playerRef.current) {
      playerRef.current = new ReplayPlayer({
        onTelemetry: (t) => {
          setTelemetry(t);
          setTelemetryStream((prev) => {
            prev.push(t);
            return prev;
          });
        },
        onForceCurve: (newStroke: ForceCurveStroke) => {
          // Save the current stroke as previous before updating
          setCurrentStroke((prevCurrent: ForceCurveStroke | null) => {
            if (prevCurrent && prevCurrent.timestamp !== newStroke.timestamp) {
              setPreviousStroke(prevCurrent);
            }
            return newStroke;
          });
        },
        onTick: (ms) => setPositionMs(ms),
        // onSchedule: (d) => setNextDelayMs(d),
        // onPlayStateChange: (p) => setPlaying(p),
      });
    }
    return playerRef.current;
  }, []);

  const onDrop = useCallback(
    async (ev: React.DragEvent) => {
      ev.preventDefault();
      const file = ev.dataTransfer?.files?.[0];
      if (!file) return;
      setIsLoading(true);
      setFileName(file.name || null);
      try {
        const text = await file.text();
        const json = JSON.parse(text);
        ensurePlayer().load(json);
        setLoaded(true);
      } catch {
        setLoaded(false);
      } finally {
        setIsLoading(false);
      }
    },
    [ensurePlayer],
  );

  const onDragOver = useCallback((ev: React.DragEvent) => {
    ev.preventDefault();
  }, []);

  const onStart = () => ensurePlayer().start();
  const onStop = () => ensurePlayer().stop();
  const onReset = () => {
    ensurePlayer().rewindToStart();
    setTelemetry(null);
    setCurrentStroke(null);
    setPreviousStroke(null);
    setPositionMs(0);
  };

  const dzMessage = getDropzoneMessage({ isLoading, loaded, fileName });

  return (
    <>
      <ThemeToggle className="fixed top-3 right-3 z-50" />
      <div className="mx-auto grid w-full max-w-screen-2xl gap-4 p-4 sm:p-6">
        <h1 className="text-2xl font-bold">Replay</h1>
        <div
          data-testid="replay-dropzone"
          className="flex h-28 items-center justify-center rounded border-2 border-dashed border-[var(--bg-highlight)] bg-[var(--bg)] text-center text-sm whitespace-pre-line text-[var(--text-secondary)]"
          onDrop={onDrop}
          onDragOver={onDragOver}
        >
          {dzMessage}
        </div>
        <div className="flex items-center gap-2">
          <button
            className="rounded border px-3 py-1"
            onClick={onStart}
            disabled={!loaded || isLoading}
          >
            Start
          </button>
          <button className="rounded border px-3 py-1" onClick={onStop} disabled={!loaded}>
            Stop
          </button>
          <button
            className="rounded border px-3 py-1 text-[var(--accent-2)]/80 hover:bg-[var(--accent-2)]/10"
            onClick={onReset}
          >
            Reset
          </button>
          <div className="text-sm text-[var(--text-muted)]">t={positionMs}ms</div>
        </div>
        <div id="dashboard" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="flex w-full items-center justify-center lg:row-span-2">
            <CircularDistanceGauge data={telemetry} />
          </div>
          <div className="w-full">
            <TelemetryPanel data={telemetry} />
          </div>
          <div className="w-full">
            <TelemetryChart data={telemetryStream.toArray()} initialProperty="powerWatts" />
          </div>
          <div className="w-full lg:col-span-2">
            <ForceCurveChart stroke={currentStroke} previousStroke={previousStroke} />
          </div>
        </div>
      </div>
    </>
  );
}

export default ReplayPage;
