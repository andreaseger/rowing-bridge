import { useRef, useState } from "react";
import "./index.css";

import { FtmsClient } from "./frontend/ftms/client";
import { SmartRowClient } from "./frontend/smartrow/ble";
import { SmartRowRecorder } from "./frontend/smartrow/recorder";
import { TelemetryWSClient } from "./frontend/ws";

export function App({ initialMode }: { initialMode?: "smartrow" | "ftms" } = {}) {
  const clientRef = useRef<SmartRowClient | null>(null);
  const wsRef = useRef<TelemetryWSClient | null>(null);
  const recorderRef = useRef<SmartRowRecorder | null>(null);
  const [status, setStatus] = useState("idle");
  const [wsStatus, setWsStatus] = useState("ws:disconnected");
  const [values, setValues] = useState<any>(null);
  const [log, setLog] = useState<string[]>([]);
  const [recActive, setRecActive] = useState(false);
  const [mode, setMode] = useState<"smartrow" | "ftms">(initialMode ?? "smartrow");

  const appendLog = (line: string) => setLog((prev) => [...prev.slice(-200), line]);

  const ensureRecorder = () => {
    if (!recorderRef.current) recorderRef.current = new SmartRowRecorder();
    return recorderRef.current;
  };

  const ensureClient = () => {
    if (!clientRef.current) {
      clientRef.current = new SmartRowClient({
        onStatus: setStatus,
        onUpdate: (v) => {
          setValues({ ...v });
          const ws = wsRef.current;
          if (ws) {
            // best-effort send; we already validated schema elsewhere
            ws.sendTelemetry({ source: "smartrow", values: v });
          }
        },
        onEvent: (t) => {
          appendLog(t);
          // Capture raw RX lines for recording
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
        onStatus: (s: string) => appendLog("ftms:" + s),
        onUpdate: (o: any) => setValues((prev: any) => ({ ...prev, ftms: o })),
        onTelemetry: (t: any) => {
          const ws = wsRef.current;
          if (ws) ws.sendTelemetry({ source: "ftms", values: t });
        },
        onError: (e: unknown) => appendLog("ftms-err: " + ((e as any)?.message ?? String(e))),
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

  const onWsConnect = () => {
    if (!wsRef.current) {
      wsRef.current = new TelemetryWSClient({
        url: "ws://localhost:3000/ws",
        onOpen: () => setWsStatus("ws:open"),
        onClose: () => setWsStatus("ws:closed"),
        onError: () => setWsStatus("ws:error"),
      });
    }
    wsRef.current.connect();
  };

  const onWsDisconnect = () => {
    wsRef.current?.disconnect();
    setWsStatus("ws:disconnected");
  };

  const onDisconnect = async () => {
    try {
      await ensureClient().disconnect();
    } catch {}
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
    <div className="mx-auto grid max-w-4xl gap-4 p-6">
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
            <span className="mx-2 inline-block h-6 w-px bg-gray-500 align-middle" />
            <button
              className="rounded border px-3 py-1"
              onClick={onRecStart}
              disabled={recActive}
              title="Start recording raw SmartRow frames"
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
          </>
        )}
        <span className="mx-2 inline-block h-6 w-px bg-gray-500 align-middle" />
        <button className="rounded border px-3 py-1" onClick={onWsConnect}>
          Connect WS
        </button>
        <button className="rounded border px-3 py-1" onClick={onWsDisconnect}>
          Disconnect WS
        </button>
      </div>
      <div className="text-sm text-gray-200">
        Status: {status} • {wsStatus} • rec:{recActive ? "on" : "off"}
      </div>
      <pre className="h-48 overflow-auto rounded bg-white p-2 text-xs text-gray-900">
        {JSON.stringify(values, null, 2)}
      </pre>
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
