import { useCallback, useRef, useState } from "react";

import { ReplayPlayer } from "./player";
import { getDropzoneMessage } from "./ui_utils";

import { useLiveView } from "@/frontend/hooks";
import type { Recording } from "@/frontend/recorder";
import { FinishScreen } from "@/frontend/screens/FinishScreen";
import { LiveScreen } from "@/frontend/screens/LiveScreen";
import { SessionTracker } from "@/frontend/session/tracker";
import type { SessionSnapshot } from "@/frontend/session/types";
import { loadSettings } from "@/frontend/settings";

/**
 * Dev page: drop a raw recording and replay it through the parser and the
 * session tracker into the same live / finish screens the app uses.
 */
export function ReplayPage() {
  const [settings] = useState(() => loadSettings());
  const trackerRef = useRef(new SessionTracker({ source: "replay" }));
  const playerRef = useRef<ReplayPlayer | null>(null);
  const positionRef = useRef(0);
  const [loaded, setLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [speed, setSpeed] = useState(1);
  const [snapshot, setSnapshot] = useState<SessionSnapshot | null>(null);
  const view = useLiveView(() => trackerRef.current, 4);

  const ensurePlayer = useCallback(() => {
    if (!playerRef.current) {
      playerRef.current = new ReplayPlayer({
        onTelemetry: (t) => trackerRef.current.ingest(t),
        onForceCurve: (stroke) => trackerRef.current.ingestForceCurve(stroke),
        onTick: (ms) => (positionRef.current = ms),
      });
    }
    return playerRef.current;
  }, []);

  const resetTracker = () => {
    trackerRef.current = new SessionTracker({ source: "replay" });
    setSnapshot(null);
  };

  const load = async (file: File | undefined | null) => {
    if (!file) return;
    setIsLoading(true);
    setFileName(file.name || null);
    try {
      const rec = JSON.parse(await file.text()) as Recording;
      ensurePlayer().load(rec);
      resetTracker();
      setLoaded(true);
    } catch {
      setLoaded(false);
    } finally {
      setIsLoading(false);
    }
  };

  const onReset = () => {
    ensurePlayer().rewindToStart();
    positionRef.current = 0;
    resetTracker();
  };

  const onFinish = async () => {
    const player = ensurePlayer();
    player.stop();
    await player.flush();
    setSnapshot(trackerRef.current.finish());
  };

  if (snapshot) {
    return (
      <FinishScreen
        snapshot={snapshot}
        lapDistanceM={settings.lapDistanceMeters}
        canDownload={false}
        onDownload={() => {}}
        onNewSession={onReset}
      />
    );
  }

  const tracker = trackerRef.current;
  const btn = "btn min-h-[32px] px-3 text-[13px]";
  return (
    <div
      onDrop={(ev) => {
        ev.preventDefault();
        void load(ev.dataTransfer?.files?.[0]);
      }}
      onDragOver={(ev) => ev.preventDefault()}
    >
      <LiveScreen
        view={view}
        targets={settings.targets}
        lapDistanceM={settings.lapDistanceMeters}
        series={tracker.getSeries()}
        splits={tracker.getSplits()}
      />
      <div
        data-testid="replay-dropzone"
        className="panel fixed top-2 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 px-2 py-1.5 opacity-90"
      >
        <label
          className={`${btn} cursor-pointer`}
          title={getDropzoneMessage({ isLoading, loaded, fileName })}
        >
          {loaded ? "Recording ✓" : "Open / drop recording"}
          <input
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => void load((e.target as HTMLInputElement).files?.[0])}
          />
        </label>
        <button className={btn} onClick={() => ensurePlayer().start()} disabled={!loaded}>
          Start
        </button>
        <button className={btn} onClick={() => ensurePlayer().stop()} disabled={!loaded}>
          Stop
        </button>
        <button className={btn} onClick={onReset}>
          Reset
        </button>
        <select
          className={btn}
          value={speed}
          onChange={(e) => {
            const s = Number((e.target as HTMLSelectElement).value);
            setSpeed(s);
            ensurePlayer().setSpeed(s);
          }}
        >
          {[1, 2, 5, 10, 30].map((s) => (
            <option key={s} value={s}>
              {s}×
            </option>
          ))}
        </select>
        <button className={btn} onClick={() => void onFinish()} disabled={!loaded}>
          Finish
        </button>
        <span className="num text-muted text-[12px]">
          t={Math.round(positionRef.current / 1000)}s
        </span>
      </div>
    </div>
  );
}

export default ReplayPage;
