import { useCallback, useEffect, useMemo, useState } from "react";

import "./index.css";
import { BridgeController, type BridgeDeps } from "@/frontend/bridge";
import AntSettingsDialog from "@/frontend/components/AntSettingsDialog";
import { setAntLogLevel } from "@/frontend/config";
import { useBridgeState, useLiveView } from "@/frontend/hooks";
import { FinishScreen } from "@/frontend/screens/FinishScreen";
import { LiveScreen } from "@/frontend/screens/LiveScreen";
import { SetupScreen } from "@/frontend/screens/SetupScreen";
import { loadSettings, saveSettings, type AppSettings } from "@/frontend/settings";

type AppProps = {
  /** override hardware access (tests, dev simulation) */
  deps?: BridgeDeps;
  simNote?: string | null;
};

export function App({ deps, simNote }: AppProps = {}) {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const bridge = useMemo(() => new BridgeController(deps, { mode: settings.mode }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const state = useBridgeState(bridge);
  const [antDialogOpen, setAntDialogOpen] = useState(false);

  const getTracker = useCallback(() => bridge.getTracker(), [bridge]);
  const live = useLiveView(getTracker, state.phase === "live" ? 4 : 1);

  useEffect(() => {
    setAntLogLevel("ERROR");
    void bridge.init();
    const onUnload = () => void bridge.dispose();
    window.addEventListener("pagehide", onUnload);
    return () => {
      window.removeEventListener("pagehide", onUnload);
      void bridge.dispose();
    };
  }, [bridge]);

  const updateSettings = useCallback(
    (next: AppSettings) => {
      setSettings(next);
      saveSettings(next);
      bridge.setMode(next.mode);
    },
    [bridge],
  );

  const onStart = useCallback(() => {
    void bridge.start({ mode: settings.mode, recordingEnabled: settings.recordingEnabled });
  }, [bridge, settings.mode, settings.recordingEnabled]);
  const onStop = useCallback(() => void bridge.stop(), [bridge]);
  const closeAntDialog = useCallback(() => setAntDialogOpen(false), []);

  if (state.phase === "live") {
    const tracker = bridge.getTracker();
    return (
      <LiveScreen
        view={live}
        targets={settings.targets}
        lapDistanceM={settings.lapDistanceMeters}
        series={tracker?.getSeries()}
        splits={tracker?.getSplits()}
        status={{ rower: state.rowerStatus, ant: state.antStatus, recording: state.recording }}
        onStop={onStop}
      />
    );
  }

  if (state.phase === "finished" && state.snapshot) {
    return (
      <FinishScreen
        snapshot={state.snapshot}
        lapDistanceM={settings.lapDistanceMeters}
        canDownload={state.hasRecording}
        busy={state.tearingDown}
        onDownload={() => bridge.downloadRecording()}
        onNewSession={() => void bridge.newSession()}
      />
    );
  }

  return (
    <>
      <SetupScreen
        state={state}
        settings={settings}
        onSettingsChange={updateSettings}
        onPrepareAnt={() => void bridge.prepareAnt()}
        onStart={onStart}
        onOpenAntSettings={() => setAntDialogOpen(true)}
        simNote={simNote}
      />
      <AntSettingsDialog isOpen={antDialogOpen} onClose={closeAntDialog} />
    </>
  );
}

export default App;
