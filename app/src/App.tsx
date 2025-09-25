import React from "react";
import { useRef, useState, useEffect } from "react";
import "./index.css";

import { AntControls } from "./frontend/ant/controls";
import type { UnifiedTelemetry } from "./frontend/common";
import TelemetryPanel from "./frontend/components/TelemetryPanel";
import Collapsible from "./frontend/components/Collapsible";
import { getWebSocketUrl, getConfig } from "./frontend/config";
import { FtmsClient } from "./frontend/ftms/ble";
import { useTelemetryWS } from "./frontend/hooks/useTelemetryWS";
import type { TelemetryWSClientLike } from "./frontend/hooks/useTelemetryWS";
import { Recorder } from "./frontend/recorder";
import { SmartRowClient } from "./frontend/smartrow/ble";
import { TelemetryWSClient } from "./frontend/ws";

export function App({ initialMode }: { initialMode?: "smartrow" | "ftms" } = {}) {
  const clientRef = useRef<SmartRowClient | null>(null);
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
  const [log, setLog] = useState<string[]>([]);
  const [recActive, setRecActive] = useState(false);
  const [mode, setMode] = useState<"smartrow" | "ftms">(initialMode ?? "smartrow");

  const appendLog = (line: string) => setLog((prev) => [...prev.slice(-200), line]);

  const ensureRecorder = () => {
    if (!recorderRef.current) recorderRef.current = new Recorder({ label: mode });
    return recorderRef.current;
  };

  // Keep a ref for older code paths that still use wsRef
  useEffect(() => {
    wsRef.current = wsClient ?? null;
  }, [wsClient]);

  const ensureClient = () => {
    if (!clientRef.current) {
      clientRef.current = new SmartRowClient({
        onStatus: setStatus,
        onTelemetry: (t) => {
          setValues({ ...t, source: "smartrow" });
          const ws = wsRef.current;
          if (ws) {
            ws.sendTelemetry({ source: "smartrow", values: t });
          }
        },
        onEvent: (t) => {
          appendLog(t);
          ensureRecorder().record(t);
        },
        onError: (e) => appendLog("ERR: " + ((e as any)?.message ?? String(e))),
      });
    }
    return clientRef.current;
  };

  const onConnect = async () => {
    try {
      await ensureClient().connect();
    } catch {}
  };
  // FTMS wiring
  const ftmsRef = useRef<FtmsClient | null>(null);
  const ensureFtms = () => {
    if (!ftmsRef.current) {
      ftmsRef.current = new FtmsClient({
        onStatus: setStatus,
        onTelemetry: (t) => {
          const ws = wsRef.current;
          setValues({ ...t, source: "ftms" });
          if (ws) {
            ws.sendTelemetry({ source: "ftms", values: t });
          }
        },
        onEvent: (t) => {
          appendLog(t);
          ensureRecorder().record(t);
        },
        onError: (e) => appendLog("ERR: " + ((e as any)?.message ?? String(e))),
      });
    }
    return ftmsRef.current;
  };
  const onFtmsConnect = async () => {
    try {
      await ensureFtms().connect();
    } catch {}
  };
  const onFtmsDisconnect = async () => {
    try {
      await ensureFtms().disconnect();
    } catch {}
  };
  const onFtmsStart = async () => {
    try {
      await ensureFtms().requestControlAndStart();
    } catch {}
  };
  const onFtmsStop = async () => {
    try {
      await ensureFtms().stopOrPause();
    } catch {}
  };

  const onDisconnect = async () => {
    try {
      await ensureClient().disconnect();
    } catch {}
  };

  const onReset = async () => {
    try {
      await ensureClient().reset();
      appendLog("SmartRow reset completed");
    } catch (e) {
      appendLog("Reset failed: " + ((e as any)?.message ?? String(e)));
    }
  };

  const onFtmsReset = async () => {
    try {
      await ensureFtms().reset();
      appendLog("FTMS reset completed");
    } catch (e) {
      appendLog("Reset failed: " + ((e as any)?.message ?? String(e)));
    }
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
        <span className="mx-2 inline-block h-6 w-px bg-gray-500 align-middle" />
        {mode === "smartrow" && (
          <>
            <button className="rounded border px-3 py-1" onClick={onConnect}>
              Connect SmartRow
            </button>
            <button className="rounded border px-3 py-1" onClick={onDisconnect}>
              Disconnect
            </button>
            <button
              className="rounded border bg-orange-100 px-3 py-1 text-orange-800 hover:bg-orange-200"
              onClick={onReset}
              disabled={status !== "connected"}
              title="Reset device and zero all values"
            >
              Reset
            </button>
          </>
        )}
        {mode === "ftms" && (
          <>
            <button className="rounded border px-3 py-1" onClick={onFtmsConnect}>
              Connect FTMS
            </button>
            <button className="rounded border px-3 py-1" onClick={onFtmsDisconnect}>
              Disconnect FTMS
            </button>
            <button className="rounded border px-3 py-1" onClick={onFtmsStart}>
              Start FTMS
            </button>
            <button className="rounded border px-3 py-1" onClick={onFtmsStop}>
              Stop FTMS
            </button>
            <button
              className="rounded border bg-orange-100 px-3 py-1 text-orange-800 hover:bg-orange-200"
              onClick={onFtmsReset}
              disabled={status !== "connected"}
              title="Reset/stop FTMS device"
            >
              Reset
            </button>
          </>
        )}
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
        Status: {status} • {wsStatus} • rec:{recActive ? "on" : "off"}
      </div>
      <TelemetryPanel data={values} />
      <AntControls wsClient={wsClient} onLog={appendLog} />
      <Collapsible title="Log" defaultOpen={false}>
        <div className="max-h-48 overflow-auto rounded border border-[var(--panel-border)] bg-[var(--panel-bg)] p-2 text-xs text-[var(--text-primary)]">
          {log.map((l, i) => (
            <div key={i}>{l}</div>
          ))}
        </div>
      </Collapsible>
    </div>
  );
}

export default App;
