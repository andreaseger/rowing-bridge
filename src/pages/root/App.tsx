import React from "react";
import { useRef, useState, useEffect } from "react";
import "@/index.css";

// ANT+ controls are unified into the main controls bar
import type { UnifiedTelemetry, UnifiedRowingClient } from "@/features/common";
import { FtmsClient } from "@/features/ftms/ble";
import { SmartRowClient } from "@/features/smartrow/ble";
import type { ForceCurveStroke } from "@/features/smartrow/parser";
import CircularDistanceGauge from "@/frontend/components/CircularDistanceGauge";
import Collapsible from "@/frontend/components/Collapsible";
import ForceCurveRechartsComponent from "@/frontend/components/ForceCurveRecharts";
import TelemetryPanel from "@/frontend/components/TelemetryPanel";
import { getWebSocketUrl, getConfig } from "@/frontend/config";
import { useTelemetryWS } from "@/frontend/hooks/useTelemetryWS";
import type { TelemetryWSClientLike } from "@/frontend/hooks/useTelemetryWS";
import { Recorder } from "@/frontend/recorder";
import { TelemetryWSClient } from "@/frontend/websocket-client";
import type { AntStatus, OutboundMessage } from "@/shared/websocket-messages";

export function App({ initialMode }: { initialMode?: "smartrow" | "ftms" } = {}) {
  const clientRef = useRef<UnifiedRowingClient | null>(null);
  const wsRef = useRef<TelemetryWSClientLike | null>(null);
  const recorderRef = useRef<Recorder | null>(null);
  const [status, setStatus] = useState("idle");
  const { wsStatus, wsClient } = useTelemetryWS({
    url: getWebSocketUrl(getConfig().wsPath),
    clientFactory: (factoryOpts) =>
      new TelemetryWSClient({
        url: factoryOpts.url,
        autoReconnect: true,
        maxReconnectAttempts: 10,
        reconnectInterval: 1000,
        keepAliveInterval: 30000,
        onOpen: factoryOpts.onOpen,
        onClose: factoryOpts.onClose,
        onError: factoryOpts.onError,
        onMessage: factoryOpts.onMessage,
      }),
  });
  const [values, setValues] = useState<UnifiedTelemetry | null>(null);
  const [currentStroke, setCurrentStroke] = useState<ForceCurveStroke | null>(null);
  const [previousStroke, setPreviousStroke] = useState<ForceCurveStroke | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [recActive, setRecActive] = useState(false);
  const [mode, setMode] = useState<"smartrow" | "ftms">(initialMode ?? "smartrow");
  const [antStatus, setAntStatus] = useState<AntStatus>({ status: "disconnected" });

  const appendLog = (line: string) => setLog((prev) => [...prev.slice(-200), line]);

  const ensureRecorder = () => {
    if (!recorderRef.current) recorderRef.current = new Recorder({ label: mode });
    return recorderRef.current;
  };

  // Keep a ref for older code paths that still use wsRef
  useEffect(() => {
    wsRef.current = wsClient ?? null;
  }, [wsClient]);

  // Consolidated ANT status listener (fired from useTelemetryWS)
  useEffect(() => {
    const handleAntStatus = (event: CustomEvent<AntStatus>) => setAntStatus(event.detail);
    window.addEventListener("ant-status-update", handleAntStatus as EventListener);
    return () => window.removeEventListener("ant-status-update", handleAntStatus as EventListener);
  }, []);

  const ensureClient = (): UnifiedRowingClient => {
    if (!clientRef.current) {
      const callbacks = {
        onStatus: setStatus,
        onTelemetry: (t: UnifiedTelemetry) => {
          setValues({ ...t, source: mode });
          const ws = wsRef.current;
          if (ws) {
            ws.sendTelemetry({ source: mode, values: t });
          }
        },
        onForceCurve: (forceCurve: ForceCurveStroke) => {
          // Save the current stroke as previous before updating
          setCurrentStroke((prevCurrent: ForceCurveStroke | null) => {
            if (prevCurrent && prevCurrent.timestamp !== forceCurve.timestamp) {
              setPreviousStroke(prevCurrent);
            }
            return forceCurve;
          });
        },
        onEvent: (t: string) => {
          appendLog(t);
          ensureRecorder().record(t);
        },
        onError: (e: unknown) => appendLog("ERR: " + ((e as any)?.message ?? String(e))),
      };

      clientRef.current =
        mode === "smartrow" ? new SmartRowClient(callbacks) : new FtmsClient(callbacks);
    }
    return clientRef.current;
  };

  const onReset = async () => {
    try {
      await ensureClient().reset();
      appendLog(`${mode} reset completed`);
    } catch (e) {
      appendLog("Reset failed: " + ((e as any)?.message ?? String(e)));
    }
  };

  // Unified Start/Stop actions
  const onStart = async () => {
    const isBtBusy =
      status === "requesting-device" || status === "connecting" || status === "reconnecting";
    const isBtConnected = status === "connected";

    if (isBtBusy || isBtConnected) return;

    try {
      const client = ensureClient();
      await client.connect();
      await client.start();
    } catch (e) {
      appendLog("start failed: " + ((e as any)?.message ?? String(e)));
    }
  };

  const onStop = async () => {
    try {
      const client = ensureClient();
      await client.stop();
    } catch (e) {
      appendLog("stop failed: " + ((e as any)?.message ?? String(e)));
    }
  };

  // ANT+ broadcasting next to Start/Stop
  const antCanStart = !!wsClient;
  const antCanStop =
    (antStatus.status === "connected" || antStatus.status === "broadcasting") && !!wsClient;

  const onAntStart = () => {
    if (!wsClient) return;
    const command: OutboundMessage = {
      channel: "control.command",
      payload: { type: "ant_start", timestamp_ms: Date.now() },
    };
    wsClient.send(command);
    appendLog("🐜 ANT+ start command sent");
  };

  const onAntStop = () => {
    if (!wsClient) return;
    const command: OutboundMessage = {
      channel: "control.command",
      payload: { type: "ant_stop", timestamp_ms: Date.now() },
    };
    wsClient.send(command);
    appendLog("🐜 ANT+ stop command sent");
  };

  const onRecStart = () => {
    ensureRecorder().start();
    setRecActive(true);
    appendLog("rec: started");
  };

  const onRecStop = () => {
    ensureRecorder().stop();
    setRecActive(false);
    appendLog("rec: stopped");
  };

  const onRecDownload = () => {
    const rec = ensureRecorder().export();
    const blob = new Blob([rec.content as unknown as ArrayBuffer], { type: rec.mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = rec.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    appendLog(`rec: downloaded ${rec.filename}`);
  };

  return (
    <div className="mx-auto grid w-full max-w-screen-lg gap-4 p-4 sm:p-6">
      <h1 className="text-2xl font-bold">Rowing Bridge</h1>
      <div className="flex flex-wrap items-center gap-2">
        <button
          className="rounded border px-3 py-1 disabled:opacity-50"
          onClick={onStart}
          disabled={
            status === "requesting-device" ||
            status === "connecting" ||
            status === "reconnecting" ||
            status === "connected"
          }
        >
          Start
        </button>
        <button
          className="rounded border px-3 py-1 disabled:opacity-50"
          onClick={onStop}
          disabled={mode === "smartrow" ? status !== "connected" : false}
        >
          Stop
        </button>
        <span className="mx-2 inline-block h-6 w-px bg-gray-500 align-middle" />
        <button
          className="rounded border px-3 py-1 disabled:opacity-50"
          onClick={onAntStart}
          disabled={!antCanStart}
          title="Connect ANT+ dongle and start broadcasting"
        >
          Start Broadcasting
        </button>
        <button
          className="rounded border px-3 py-1 disabled:opacity-50"
          onClick={onAntStop}
          disabled={!antCanStop}
        >
          Stop Broadcasting
        </button>
        <span className="mx-2 inline-block h-6 w-px bg-gray-500 align-middle" />
        <button
          className="rounded border bg-orange-100 px-3 py-1 text-orange-800 hover:bg-orange-200"
          onClick={onReset}
          disabled={status !== "connected"}
          title="Reset device and zero all values"
        >
          Reset
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          className="rounded border px-3 py-1"
          onClick={onRecStart}
          disabled={recActive}
          title="Start recording raw frames"
        >
          Start Rec
        </button>
        <button
          className="rounded border px-3 py-1"
          onClick={onRecStop}
          disabled={!recActive}
          title="Stop recording"
        >
          Stop Rec
        </button>
        <button
          className="rounded border px-3 py-1"
          onClick={onRecDownload}
          title="Download last recording as JSON"
        >
          Download Rec
        </button>
      </div>

      <div className="text-sm text-[var(--text-muted)]">
        Status: {status} • {wsStatus} • ant:{antStatus.status} • rec:{recActive ? "on" : "off"}
      </div>

      {/* Main dashboard with responsive layout */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:gap-8">
        {/* Left column: Circular gauge */}
        <div className="flex items-center justify-center">
          <CircularDistanceGauge data={values} size={520} />
        </div>

        {/* Right column: Telemetry and Force Curve stacked */}
        <div className="flex flex-col gap-4">
          <TelemetryPanel data={values} />
          {currentStroke && (
            <ForceCurveRechartsComponent stroke={currentStroke} previousStroke={previousStroke} />
          )}
        </div>
      </div>
      <Collapsible title="Log" defaultOpen={false}>
        <div className="max-h-48 overflow-auto rounded border border-[var(--panel-border)] bg-[var(--panel-bg)] p-2 text-xs text-[var(--text-primary)]">
          {log.map((l, i) => (
            <div key={i}>{l}</div>
          ))}
        </div>
      </Collapsible>

      {/* Bottom mode switch */}
      <div className="mt-2 flex items-center justify-between gap-2 border-t border-[var(--panel-border)] pt-2">
        <div className="text-sm text-[var(--text-muted)]">Mode</div>
        <div className="flex items-center gap-2">
          <button
            className={`rounded border px-3 py-1 ${mode === "smartrow" ? "bg-white text-gray-900" : ""}`}
            onClick={() => setMode("smartrow")}
          >
            SmartRow
          </button>
          <button
            className={`rounded border px-3 py-1 ${mode === "ftms" ? "bg-white text-gray-900" : ""}`}
            onClick={() => setMode("ftms")}
          >
            FTMS
          </button>
        </div>
      </div>
    </div>
  );
}

export default App;
