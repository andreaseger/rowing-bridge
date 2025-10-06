import Denque from "denque";
import React from "react";
import { useRef, useState, useEffect } from "react";
import "@/index.css";

// Reuse existing components
import { AntFeBroadcaster } from "@/features/ant/broadcaster";
import { createUsbAdapter } from "@/features/ant/usb-factory";
import type { UnifiedTelemetry, UnifiedRowingClient } from "@/features/common";
import { FtmsClient } from "@/features/ftms/ble";
import { SmartRowClient } from "@/features/smartrow/ble";
import type { ForceCurveStroke } from "@/features/smartrow/parser";
import CircularDistanceGauge from "@/frontend/components/CircularDistanceGauge";
import ForceCurveChart from "@/frontend/components/ForceCurveChart.tsx";
import TelemetryPanel from "@/frontend/components/TelemetryPanel";
import ThemeToggle from "@/frontend/components/ThemeToggle";
// Reuse existing clients and types
import { getAntConfig, setAntLogLevel } from "@/frontend/config";
import { Recorder } from "@/frontend/recorder";

// ANT+ broadcaster for local broadcasting

export function App({ initialMode }: { initialMode?: "smartrow" | "ftms" } = {}) {
  const clientRef = useRef<UnifiedRowingClient | null>(null);
  const recorderRef = useRef<Recorder | null>(null);
  const antBroadcasterRef = useRef<AntFeBroadcaster | null>(null);
  const telemetryQueueRef = useRef<Denque<UnifiedTelemetry>>(
    new Denque<UnifiedTelemetry>([], { capacity: 50 }),
  );

  const [status, setStatus] = useState("idle");
  const [values, setValues] = useState<UnifiedTelemetry | null>(null);
  const [currentStroke, setCurrentStroke] = useState<ForceCurveStroke | null>(null);
  const [previousStroke, setPreviousStroke] = useState<ForceCurveStroke | null>(null);
  const [recActive, setRecActive] = useState(false);
  const [mode, setMode] = useState<"smartrow" | "ftms">(initialMode ?? "smartrow");
  const [antStatus, setAntStatus] = useState<string>("disconnected");
  const [antConfig, setAntConfig] = useState<Awaited<ReturnType<typeof getAntConfig>> | null>(null);
  const [logLevel] = useState<"ERROR" | "WARN" | "INFO" | "DEBUG">("ERROR");

  const appendLog = (line: string) => {
    console.log(line);
  };

  // Load ANT+ configuration on component mount
  useEffect(() => {
    getAntConfig()
      .then((config) => {
        setAntConfig(config);
        appendLog("ANT+ configuration loaded successfully");
      })
      .catch((error) => {
        appendLog(`Failed to load ANT+ configuration: ${error.message}`);
      });
  }, []);

  // Set initial log level
  useEffect(() => {
    setAntLogLevel(logLevel);
  }, [logLevel]);

  const ensureRecorder = () => {
    if (!recorderRef.current) recorderRef.current = new Recorder({ label: mode });
    return recorderRef.current;
  };

  const ensureAntBroadcaster = async () => {
    if (!antBroadcasterRef.current) {
      try {
        const usbAdapter = await createUsbAdapter({ implementation: "webusb" });
        antBroadcasterRef.current = new AntFeBroadcaster(usbAdapter);

        // // Set up telemetry update handler
        // const updateTelemetry = () => {
        //   const queue = telemetryQueueRef.current;
        //   const latest = queue.shift();
        //   if (latest) {
        //     antBroadcasterRef.current?.updateTelemetry(latest);
        //   }
        // };

        // // Update ANT+ broadcaster every 250ms (4Hz broadcast rate)
        // const antInterval = setInterval(updateTelemetry, 250);

        // Clean up interval on unmount
        // const cleanup = () => clearInterval(antInterval);
        // window.addEventListener("beforeunload", cleanup);
      } catch (error) {
        appendLog(
          `ANT+ initialization failed: ${error instanceof Error ? error.message : String(error)}`,
        );
        throw error;
      }
    }
    return antBroadcasterRef.current;
  };

  const ensureClient = (): UnifiedRowingClient => {
    if (!clientRef.current) {
      const callbacks = {
        onStatus: setStatus,
        onTelemetry: (t: UnifiedTelemetry) => {
          const telemetryWithSource = { ...t, source: mode };

          // Update UI state immediately
          setValues(telemetryWithSource);

          // Add to telemetry queue for ANT+ broadcasting
          const queue = telemetryQueueRef.current;
          queue.push(telemetryWithSource);

          // Send to ANT+ broadcaster if available, data merged into ANT+ FE model
          const antBroadcaster = antBroadcasterRef.current;
          if (antBroadcaster) {
            antBroadcaster.updateTelemetry(t);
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

      // Also reset ANT+ broadcaster if it's initialized
      if (antBroadcasterRef.current) {
        antBroadcasterRef.current.reset();
        appendLog("ANT+ broadcaster reset");
      }

      telemetryQueueRef.current.clear();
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
      if (antBroadcaster && antConfig) {
        await antBroadcaster.start({
          deviceNumber: antConfig.deviceNumber,
          manufacturerId: antConfig.manufacturerId,
          productId: antConfig.productId,
          hwRevision: antConfig.hwRevision,
          swMain: antConfig.swMain,
          swSupplemental: antConfig.swSupplemental,
          networkKey: antConfig.networkKey,
          lapDistanceMeters: antConfig.lapDistanceMeters,
        });
        // The broadcaster will set status to "broadcasting" internally
        appendLog("🐜 ANT+ broadcasting started");
      } else if (!antConfig) {
        appendLog("ANT+ start failed: Configuration not loaded");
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
    <>
      <ThemeToggle />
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
            disabled={status !== "connected" || !antConfig || antStatus === "broadcasting"}
            title="Connect ANT+ dongle and start broadcasting"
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
            className="rounded border px-3 py-1 text-[var(--accent-2)]/80 hover:bg-[var(--accent-2)]/10"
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

        <div className="text-sm text-[var(--text-secondary)]">
          Status: {status} • ANT+:
          {antStatus === "broadcasting"
            ? "broadcasting"
            : antStatus === "connected"
              ? "connected"
              : "disconnected"}{" "}
          • Log:{logLevel} • Config:{antConfig ? "loaded" : "loading..."} • rec:
          {recActive ? "on" : "off"}
        </div>

        {/* Main dashboard with responsive layout */}
        <div id="dashboard" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="flex w-full items-center justify-center lg:row-span-2">
            <CircularDistanceGauge data={values} />
          </div>
          <div className="w-full">
            <TelemetryPanel data={values} />
          </div>
          <div className="w-full">
            {currentStroke && (
              <ForceCurveChart stroke={currentStroke} previousStroke={previousStroke} />
            )}
          </div>
        </div>

        {/* Bottom mode switch */}
        <div className="mt-2 flex items-center justify-between gap-2 border-t border-[var(--bg-highlight)] pt-2">
          <div className="text-sm text-[var(--text-primary)]">Mode</div>
          <div className="flex items-center gap-2">
            <button
              className={`rounded border px-3 py-1 ${mode === "smartrow" ? "bg-[var(--text-emphasized)] text-gray-900" : ""}`}
              onClick={() => setMode("smartrow")}
            >
              SmartRow
            </button>
            <button
              className={`rounded border px-3 py-1 ${mode === "ftms" ? "bg-[var(--text-emphasized)] text-gray-900" : ""}`}
              onClick={() => setMode("ftms")}
            >
              FTMS
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

export default App;
