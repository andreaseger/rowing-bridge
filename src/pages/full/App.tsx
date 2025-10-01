import React from "react";
import { useRef, useState, useEffect } from "react";
import "../../index.css";

// Reuse existing components
import CircularDistanceGauge from "../../frontend/components/CircularDistanceGauge";
import Collapsible from "../../frontend/components/Collapsible";
import ForceCurve from "../../frontend/components/ForceCurve";
import TelemetryPanel from "../../frontend/components/TelemetryPanel";

// Reuse existing clients and types
import type { UnifiedTelemetry, UnifiedRowingClient } from "../../frontend/common";
import { getConfig } from "../../frontend/config";
import { FtmsClient } from "../../frontend/ftms/ble";
import { Recorder } from "../../frontend/recorder";
import { SmartRowClient } from "../../frontend/smartrow/ble";
import { TelemetryCircularQueue } from "../../frontend/utils/CircularQueue";

// ANT+ broadcaster for local broadcasting
import { AntFeBroadcaster } from "../../backend/ant/broadcaster";
import { createUsbAdapter } from "../../backend/ant/usb-factory";

export function App({ initialMode }: { initialMode?: "smartrow" | "ftms" } = {}) {
  const clientRef = useRef<UnifiedRowingClient | null>(null);
  const recorderRef = useRef<Recorder | null>(null);
  const antBroadcasterRef = useRef<AntFeBroadcaster | null>(null);
  const telemetryQueueRef = useRef<TelemetryCircularQueue | null>(null);

  const [status, setStatus] = useState("idle");
  const [values, setValues] = useState<UnifiedTelemetry | null>(null);
  const [lastForceCurve, setLastForceCurve] = useState<{
    samples: { position: number; force: number }[];
  } | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [recActive, setRecActive] = useState(false);
  const [mode, setMode] = useState<"smartrow" | "ftms">(initialMode ?? "smartrow");
  const [antStatus, setAntStatus] = useState<string>("disconnected");

  const appendLog = (line: string) => setLog((prev) => [...prev.slice(-200), line]);

  const ensureRecorder = () => {
    if (!recorderRef.current) recorderRef.current = new Recorder({ label: mode });
    return recorderRef.current;
  };

  const ensureTelemetryQueue = () => {
    if (!telemetryQueueRef.current) {
      telemetryQueueRef.current = new TelemetryCircularQueue(50); // Buffer for 50 telemetry samples
    }
    return telemetryQueueRef.current;
  };

  const ensureAntBroadcaster = async () => {
    if (!antBroadcasterRef.current) {
      try {
        const usbAdapter = await createUsbAdapter({ implementation: "webusb" });
        antBroadcasterRef.current = new AntFeBroadcaster(usbAdapter);

        // Set up telemetry update handler
        const updateTelemetry = () => {
          const queue = ensureTelemetryQueue();
          const latest = queue.getLatestTelemetry();
          if (latest) {
            antBroadcasterRef.current?.updateTelemetry(latest.telemetry);
          }
        };

        // Update ANT+ broadcaster every 250ms (4Hz broadcast rate)
        const antInterval = setInterval(updateTelemetry, 250);

        // Clean up interval on unmount
        const cleanup = () => clearInterval(antInterval);
        window.addEventListener('beforeunload', cleanup);

        antBroadcasterRef.current = antBroadcasterRef.current;
      } catch (error) {
        appendLog(`ANT+ initialization failed: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    return antBroadcasterRef.current;
  };

  const ensureClient = (): UnifiedRowingClient => {
    if (!clientRef.current) {
      const callbacks = {
        onStatus: setStatus,
        onTelemetry: (t: any) => {
          const telemetryWithSource = { ...t, source: mode };

          // Update UI state immediately
          setValues(telemetryWithSource);

          // Add to telemetry queue for ANT+ broadcasting
          const queue = ensureTelemetryQueue();
          queue.addTelemetry(t, mode);

          // Send to ANT+ broadcaster if available
          const antBroadcaster = antBroadcasterRef.current;
          if (antBroadcaster) {
            antBroadcaster.updateTelemetry(t);
          }
        },
        onForceCurve: (forceCurve: any) => {
          // Handle force curve data from dedicated callback
          if (forceCurve?.samples) {
            setLastForceCurve({ samples: forceCurve.samples });
          }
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

      // Initialize ANT+ broadcaster after successful connection
      await ensureAntBroadcaster();
    } catch (e) {
      appendLog("start failed: " + ((e as any)?.message ?? String(e)));
    }
  };

  const onStop = async () => {
    try {
      const client = ensureClient();
      await client.stop();

      // Stop ANT+ broadcasting
      if (antBroadcasterRef.current) {
        await antBroadcasterRef.current.stop();
        setAntStatus("disconnected");
        appendLog("ANT+ broadcasting stopped");
      }
    } catch (e) {
      appendLog("stop failed: " + ((e as any)?.message ?? String(e)));
    }
  };

  const onAntStart = async () => {
    try {
      const antBroadcaster = await ensureAntBroadcaster();
      if (antBroadcaster) {
        // Get ANT+ config from the existing config system
        const config = getConfig();
        await antBroadcaster.start({
          deviceNumber: config.antDeviceNumber || 12345,
          manufacturerId: config.antManufacturerId || 255,
          productId: config.antProductId || 1,
          hwRevision: config.antHwRevision || 1,
          swMain: config.antSwMain || 1,
          swSupplemental: config.antSwSupplemental || 1,
          networkKey: config.antNetworkKey || new Uint8Array([0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]),
        });
        setAntStatus("broadcasting");
        appendLog("🐜 ANT+ broadcasting started");
      }
    } catch (e) {
      appendLog("ANT+ start failed: " + ((e as any)?.message ?? String(e)));
    }
  };

  const onAntStop = async () => {
    try {
      if (antBroadcasterRef.current) {
        await antBroadcasterRef.current.stop();
        setAntStatus("disconnected");
        appendLog("🐜 ANT+ broadcasting stopped");
      }
    } catch (e) {
      appendLog("ANT+ stop failed: " + ((e as any)?.message ?? String(e)));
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

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (antBroadcasterRef.current) {
        antBroadcasterRef.current.stop().catch(console.error);
      }
    };
  }, []);

  return (
    <div className="mx-auto grid w-full max-w-screen-lg gap-4 p-4 sm:p-6">
      <h1 className="text-2xl font-bold">Rowing Bridge - Full Client</h1>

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
          disabled={status !== "connected" || antStatus === "broadcasting"}
        >
          Start ANT+ Broadcast
        </button>
        <button
          className="rounded border px-3 py-1 disabled:opacity-50"
          onClick={onAntStop}
          disabled={antStatus !== "broadcasting"}
        >
          Stop ANT+ Broadcast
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
        Status: {status} • ant:{antStatus} • rec:{recActive ? "on" : "off"}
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
          {lastForceCurve && <ForceCurve stroke={lastForceCurve} currentForce={values?.force} />}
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
