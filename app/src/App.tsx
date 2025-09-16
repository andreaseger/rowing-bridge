import { useRef, useState } from "react";
import "./index.css";

import { SmartRowClient } from "./frontend/smartrow/ble";
import { TelemetryWSClient } from "./frontend/ws";

export function App() {
  const clientRef = useRef<SmartRowClient | null>(null);
  const wsRef = useRef<TelemetryWSClient | null>(null);
  const [status, setStatus] = useState("idle");
  const [wsStatus, setWsStatus] = useState("ws:disconnected");
  const [values, setValues] = useState<any>(null);
  const [log, setLog] = useState<string[]>([]);

  const appendLog = (line: string) => setLog(prev => [...prev.slice(-200), line]);

  const ensureClient = () => {
    if (!clientRef.current) {
      clientRef.current = new SmartRowClient({
        onStatus: setStatus,
        onUpdate: v => {
          setValues({ ...v });
          const ws = wsRef.current;
          if (ws) {
            // best-effort send; we already validated schema elsewhere
            ws.sendTelemetry({ source: "smartrow", values: v });
          }
        },
        onEvent: t => appendLog(t),
        onError: e => appendLog("ERR: " + ((e as any)?.message ?? String(e))),
      });
    }
    return clientRef.current;
  };

  const onConnect = async () => {
    try {
      await ensureClient().connect();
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

  return (
    <div className="max-w-4xl mx-auto p-6 grid gap-4">
      <h1 className="text-2xl font-bold">Rowing Bridge</h1>
      <div className="flex gap-2">
        <button className="px-3 py-1 border rounded" onClick={onConnect}>Connect SmartRow</button>
        <button className="px-3 py-1 border rounded" onClick={onDisconnect}>Disconnect</button>
        <button className="px-3 py-1 border rounded" onClick={onWsConnect}>Connect WS</button>
        <button className="px-3 py-1 border rounded" onClick={onWsDisconnect}>Disconnect WS</button>
      </div>
      <div className="text-sm text-gray-200">Status: {status} • {wsStatus}</div>
      <pre className="text-xs bg-white text-gray-900 p-2 rounded max-h-48 overflow-auto">{JSON.stringify(values, null, 2)}</pre>
      <div>
        <div className="font-medium mb-1">Log</div>
        <div className="text-xs bg-white text-gray-900 p-2 rounded max-h-48 overflow-auto">
          {log.map((l, i) => (
            <div key={i}>{l}</div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default App;
