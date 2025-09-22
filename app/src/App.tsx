import React from "react";
import { useRef, useState, useEffect } from "react";
import "./index.css";

import { AntControls, type AntStatus } from "./frontend/ant/controls";
import type { UnifiedTelemetry } from "./frontend/common";
import { getWebSocketUrl, getConfig } from "./frontend/config";
import { FtmsClient } from "./frontend/ftms/ble";
import { Recorder } from "./frontend/recorder";
import { SmartRowClient } from "./frontend/smartrow/ble";
import { TelemetryWSClient } from "./frontend/ws";

function formatPace(sec?: number): string {
  if (!sec || sec <= 0) return "-";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60)
    .toString()
    .padStart(2, "0");
  return `${m}:${s}/500m`;
}

function TelemetryPanel({ data }: { data: UnifiedTelemetry | null }) {
  return (
    <div
      data-testid="telemetry-panel"
      className="h-48 overflow-auto rounded bg-white p-3 text-sm text-gray-900"
    >
      {data ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <div>
            <div className="text-xs text-gray-500">Source</div>
            <div className="text-base font-semibold uppercase">{data.source ?? "-"}</div>
          </div>
          <div>
            <div className="text-xs text-gray-500">Stroke Rate</div>
            <div className="text-base font-semibold">{data.strokeRate_spm ?? 0} spm</div>
          </div>
          <div>
            <div className="text-xs text-gray-500">Power</div>
            <div className="text-base font-semibold">{data.power_w ?? 0} W</div>
          </div>
          <div>
            <div className="text-xs text-gray-500">Pace</div>
            <div className="text-base font-semibold">{formatPace(data.pace_s_500m)}</div>
          </div>
          <div>
            <div className="text-xs text-gray-500">Distance</div>
            <div className="text-base font-semibold">{data.distance_m ?? 0} m</div>
          </div>
          <div>
            <div className="text-xs text-gray-500">Strokes</div>
            <div className="text-base font-semibold">{data.strokeCount ?? 0}</div>
          </div>
          <div>
            <div className="text-xs text-gray-500">Avg Power</div>
            <div className="text-base font-semibold">{data.avgPower_w ?? 0} W</div>
          </div>
          <div>
            <div className="text-xs text-gray-500">Elapsed</div>
            <div className="text-base font-semibold">{data.elapsedTime_s ?? 0} s</div>
          </div>
          <div>
            <div className="text-xs text-gray-500">HR</div>
            <div className="text-base font-semibold">{data.heartRate_bpm ?? 0} bpm</div>
          </div>
        </div>
      ) : (
        <div className="text-gray-500">No telemetry yet</div>
      )}
    </div>
  );
}

export function App({ initialMode }: { initialMode?: "smartrow" | "ftms" } = {}) {
  const clientRef = useRef<SmartRowClient | null>(null);
  const wsRef = useRef<TelemetryWSClient | null>(null);
  const recorderRef = useRef<Recorder | null>(null);
  const [status, setStatus] = useState("idle");
  const [wsStatus, setWsStatus] = useState("ws:connecting");
  const [values, setValues] = useState<UnifiedTelemetry | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [recActive, setRecActive] = useState(false);
  const [mode, setMode] = useState<"smartrow" | "ftms">(initialMode ?? "smartrow");

  const appendLog = (line: string) => setLog((prev) => [...prev.slice(-200), line]);

  const ensureRecorder = () => {
    if (!recorderRef.current) recorderRef.current = new Recorder({ label: mode });
    return recorderRef.current;
  };

  // Auto-connect to WebSocket on app load with reconnection
  useEffect(() => {
    if (!wsRef.current) {
      const config = getConfig();
      const wsUrl = getWebSocketUrl(config.wsPath);

      appendLog(`🔗 Connecting to WebSocket: ${wsUrl}`);

      wsRef.current = new TelemetryWSClient({
        url: wsUrl,
        autoReconnect: true,
        maxReconnectAttempts: 10,
        reconnectInterval: 1000,
        keepAliveInterval: 30000,
        onOpen: () => {
          setWsStatus("ws:connected");
          appendLog(`🔗 WebSocket connected to ${wsUrl}`);
        },
        onClose: (ev) => {
          const code = ev?.code;
          if (code === 1000) {
            setWsStatus("ws:closed");
            appendLog("🔗 WebSocket closed normally");
          } else if (code === 1006) {
            setWsStatus("ws:reconnecting");
            appendLog("🔗 WebSocket connection lost, reconnecting...");
          } else {
            setWsStatus("ws:error");
            appendLog(`🔗 WebSocket closed with code ${code}`);
          }
        },
        onError: () => {
          setWsStatus("ws:error");
          appendLog("❌ WebSocket connection error");
        },
        onMessage: (data) => {
          if (data && typeof data === "object") {
            if ("channel" in data && data.channel === "server.event") {
              // Handle server events, including ANT+ status updates
              const event = data as any;
              if (event.payload?.type === "ant_status" && event.payload?.ant_status) {
                // Dispatch ANT+ status update as a custom event
                const antStatusEvent = new CustomEvent("ant-status-update", {
                  detail: event.payload.ant_status as AntStatus,
                });
                window.dispatchEvent(antStatusEvent);
              }
            }
          }
        },
      });
    }

    // Connect immediately
    wsRef.current.connect();

    // Cleanup on unmount
    return () => {
      if (wsRef.current) {
        wsRef.current.disconnect();
        wsRef.current = null;
      }
    };
  }, []); // Empty dependency array means this runs once on mount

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
    <div className="mx-auto grid w-[85vw] gap-4 p-6">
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
      <div className="text-sm text-gray-200">
        Status: {status} • {wsStatus} • rec:{recActive ? "on" : "off"}
      </div>
      <TelemetryPanel data={values} />
      <AntControls wsClient={wsRef.current} onLog={appendLog} />
      <div>
        <div className="mb-1 font-medium">Log</div>
        <div className="max-h-48 overflow-auto rounded bg-white p-2 text-xs text-gray-900">
          {log.map((l, i) => (
            <div key={i}>{l}</div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default App;
