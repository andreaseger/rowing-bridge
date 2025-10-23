import Denque from "denque";
import React, { useRef, useState, useEffect, useCallback } from "react";
import "./index.css";

import { useWakeLock } from "./frontend/hooks/useWakeLock";

import {
  AntFeBroadcaster,
  createUsbAdapter,
  type UnifiedTelemetry,
  type UnifiedRowingClient,
  FtmsClient,
  SmartRowClient,
  type ForceCurveStroke,
  HeartRateClient,
} from "@/features";
import {
  AntButton,
  Collapsible,
  TelemetryChart,
  TelemetryPanel,
  ThemeToggle,
  SettingsButton,
  CircularDistanceGauge,
  ForceCurveChart,
  ModeSwitch,
  ConfigDialog,
  HeartRateButton,
} from "@/frontend/components";

// Reuse existing clients and types
import {
  getAntConfig,
  setAntLogLevel,
  saveAntClientConfig,
  DEFAULT_ANT_CLIENT_CONFIG,
  hexStringToUint8Array,
  type AntClientConfig,
} from "@/frontend/config";
import { Recorder } from "@/frontend/recorder";

export function App({ initialMode }: { initialMode?: "smartrow" | "ftms" } = {}) {
  const clientRef = useRef<UnifiedRowingClient | null>(null);
  const recorderRef = useRef<Recorder | null>(null);
  const antBroadcasterRef = useRef<AntFeBroadcaster | null>(null);
  const hrClientRef = useRef<HeartRateClient | null>(null);

  const [status, setStatus] = useState("idle");
  const [values, setValues] = useState<UnifiedTelemetry | null>(null);
  const [currentStroke, setCurrentStroke] = useState<ForceCurveStroke | null>(null);
  const [previousStroke, setPreviousStroke] = useState<ForceCurveStroke | null>(null);
  const [recordingEnabled, setRecordingEnabled] = useState(false);
  const [mode, setMode] = useState<"smartrow" | "ftms">(initialMode ?? "smartrow");
  const [antStatus, setAntStatus] = useState<string>("disconnected");
  const [antConfig, setAntConfig] = useState<Awaited<ReturnType<typeof getAntConfig>> | null>(null);
  const [localAntEditable, setLocalAntEditable] =
    useState<AntClientConfig>(DEFAULT_ANT_CLIENT_CONFIG);
  const [lapDistanceMeters, setLapDistanceMeters] = useState<number>(500);
  const [logLevel] = useState<"ERROR" | "WARN" | "INFO" | "DEBUG">("ERROR");
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [telemetryStream, setTelemetryStream] = useState<Denque<UnifiedTelemetry>>(
    new Denque<UnifiedTelemetry>([], { capacity: 2000 }),
  );
  const [hrStatus, setHrStatus] = useState<string>("disconnected");
  const [latestHeartRate, setLatestHeartRate] = useState<number | null>(null);

  const wakeLock = useWakeLock();

  // Memoized callbacks to prevent unnecessary re-renders
  const onCloseConfigDialog = useCallback(() => {
    setIsConfigOpen(false);
  }, []);

  const onOpenConfigDialog = useCallback(() => {
    setIsConfigOpen(true);
  }, []);

  // Unified control state
  const [controlState, setControlState] = useState<
    "idle" | "connecting" | "starting_ant" | "running"
  >("idle");

  const appendLog = useCallback(
    (line: string) => {
      if (logLevel === "DEBUG") {
        console.log(line);
      }
    },
    [logLevel],
  );
  const appendErrorLog = (line: string) => {
    console.error(line);
  };

  useEffect(() => {
    let mounted = true;
    getAntConfig()
      .then((config) => {
        if (!mounted) return;
        setAntConfig(config);
        // expose editable copy for the ConfigDialog
        setLocalAntEditable({
          deviceNumber: config.deviceNumber,
          manufacturerId: config.manufacturerId,
          productId: config.productId,
          hwRevision: config.hwRevision,
          swMain: config.swMain,
          swSupplemental: config.swSupplemental,
          networkKeyHex: Array.from(config.networkKey, (b) => b.toString(16).padStart(2, "0")).join(
            "",
          ),
        });
        appendLog("ANT+ configuration loaded successfully");
      })
      .catch((error) => {
        appendLog(`Failed to load ANT+ configuration: ${error.message}`);
      });

    return () => {
      mounted = false;
    };
  }, [appendLog]);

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
      } catch (error) {
        appendErrorLog(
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
          // Merge heart rate if available
          const telemetryWithHR = latestHeartRate ? { ...t, heartRateBpm: latestHeartRate } : t;
          const telemetryWithSource = { ...telemetryWithHR, source: mode };

          // Update UI state immediately
          setValues(telemetryWithSource);

          // Send to ANT+ broadcaster if available (ANT+ mapper ignores heartRateBpm)
          const antBroadcaster = antBroadcasterRef.current;
          if (antBroadcaster) {
            antBroadcaster.updateTelemetry(telemetryWithHR);
          }

          setTelemetryStream((prev) => {
            prev.push(telemetryWithHR);
            return prev;
          });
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
        onError: (e: unknown) => appendErrorLog("ERR: " + ((e as any)?.message ?? String(e))),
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

      appendLog(`${mode} reset completed`);
    } catch (e) {
      appendErrorLog("Reset failed: " + ((e as any)?.message ?? String(e)));
    }
  };

  // Heart Rate sensor handlers
  const onHrConnect = async () => {
    try {
      if (!hrClientRef.current) {
        hrClientRef.current = new HeartRateClient({
          onHeartRate: (bpm) => {
            setLatestHeartRate(bpm);
          },
          onStatus: (status) => {
            setHrStatus(status);
            appendLog(`HR sensor: ${status}`);
          },
          onError: (err) => {
            appendErrorLog("HR sensor error: " + ((err as any)?.message ?? String(err)));
          },
        });
      }

      await hrClientRef.current.connect();
      appendLog("✅ Heart rate sensor connected");
    } catch (e) {
      appendErrorLog("HR connection failed: " + ((e as any)?.message ?? String(e)));
    }
  };

  const onHrDisconnect = async () => {
    try {
      if (hrClientRef.current) {
        await hrClientRef.current.disconnect();
        setLatestHeartRate(null);
        appendLog("Heart rate sensor disconnected");
      }
    } catch (e) {
      appendErrorLog("HR disconnect failed: " + ((e as any)?.message ?? String(e)));
    }
  };

  // ANT USB setup (select WebUSB device ahead of time)
  const onAntSetup = async () => {
    try {
      if (antBroadcasterRef.current) {
        appendLog("ANT+ broadcaster already prepared");
        return;
      }
      if (!antConfig) {
        throw new Error("ANT+ configuration not loaded");
      }

      const antBroadcaster = await ensureAntBroadcaster();
      await antBroadcaster.connect({
        deviceNumber: antConfig.deviceNumber,
        manufacturerId: antConfig.manufacturerId,
        productId: antConfig.productId,
        hwRevision: antConfig.hwRevision,
        swMain: antConfig.swMain,
        swSupplemental: antConfig.swSupplemental,
        networkKey: antConfig.networkKey,
      } as any);
      setAntStatus("connected");
      appendLog("✅ ANT+ USB device selected and connected");
    } catch (e) {
      appendErrorLog("ANT USB setup failed: " + ((e as any)?.message ?? String(e)));
    }
  };

  // Unified control actions
  const onUnifiedStart = async () => {
    const isBtBusy =
      status === "requesting-device" ||
      status === "connecting" ||
      status === "connecting-previous" ||
      status === "reconnecting";

    if (isBtBusy || controlState !== "idle") return;

    try {
      setControlState("connecting");
      appendLog(`Connecting to ${mode}...`);

      // Connect to rower (Bluetooth device selection)
      const client = ensureClient();
      await client.connect();
      await client.start();

      // Start ANT+ broadcasting only if already prepared via ANT setup button
      if (antBroadcasterRef.current && antConfig) {
        setControlState("starting_ant");
        await antBroadcasterRef.current.start({
          deviceNumber: antConfig.deviceNumber,
          manufacturerId: antConfig.manufacturerId,
          productId: antConfig.productId,
          hwRevision: antConfig.hwRevision,
          swMain: antConfig.swMain,
          swSupplemental: antConfig.swSupplemental,
          networkKey: antConfig.networkKey,
        } as any);
        setAntStatus("broadcasting");
      }

      setControlState("running");
      appendLog(
        `✅ Connected to ${mode}${antBroadcasterRef.current ? " and ANT+ broadcasting" : ""}`,
      );

      // Start recording if enabled
      if (recordingEnabled) {
        ensureRecorder().start();
        appendLog("Recording started automatically");
        console.log("Recording started automatically");
      }

      // Request wake lock
      if (wakeLock.isSupported) {
        await wakeLock.requestWakeLock();
      }
    } catch (e) {
      setControlState("idle");
      appendErrorLog("Unified start failed: " + ((e as any)?.message ?? String(e)));
    }
  };

  const onUnifiedStop = async () => {
    if (controlState !== "running") return;

    try {
      // Stop recording if active
      if (ensureRecorder().active) {
        ensureRecorder().stop();
        appendLog("Recording stopped");
      }

      // Release wake lock
      if (wakeLock.isActive) {
        await wakeLock.releaseWakeLock();
      }

      appendLog("Stopping all connections...");
      // Stop ANT+ broadcasting first
      if (antBroadcasterRef.current) {
        await antBroadcasterRef.current.stop();
        setAntStatus("connected");
      }

      // Stop/disconnect rower
      const client = ensureClient();
      await client.stop();

      setControlState("idle");
      appendLog("✅ All connections stopped");
    } catch (e) {
      appendErrorLog("Unified stop failed: " + ((e as any)?.message ?? String(e)));
    }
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
      if (hrClientRef.current) {
        hrClientRef.current.disconnect().catch(console.error);
      }
    };
  }, []);

  return (
    <>
      <ThemeToggle className="absolute top-3 right-3 z-50" />
      <SettingsButton onClick={onOpenConfigDialog} className="absolute top-3 right-12 z-50" />
      <div className="mx-auto grid w-full max-w-screen-2xl gap-4 p-4 sm:p-6">
        <h1 className="text-2xl font-bold">Rowing Bridge</h1>

        <div className="xl:flex xl:flex-row xl:items-center xl:gap-2">
          <div className="flex flex-row items-center gap-1 xl:flex-1/4">
            <AntButton
              onClick={onAntSetup}
              disabled={!!antBroadcasterRef.current || controlState !== "idle"}
              title="Setup ANT USB dongle (select device)"
              className="rounded border bg-[var(--bg-highlight)] px-3 py-1 hover:bg-[var(--accent-1)]/30 disabled:opacity-50"
            />
            <span className="mx-2 inline-block h-6 w-px bg-[var(--text-secondary)] align-middle" />
            <HeartRateButton
              onClick={hrStatus === "connected" ? onHrDisconnect : onHrConnect}
              disabled={hrStatus === "connecting"}
              title={
                hrStatus === "connected"
                  ? `Heart Rate: ${latestHeartRate ?? "—"} bpm (click to disconnect)`
                  : "Connect heart rate sensor"
              }
              className="rounded border bg-[var(--bg-highlight)] px-3 py-1 hover:bg-[var(--accent-1)]/30 disabled:opacity-50"
            />
            <span className="mx-2 inline-block h-6 w-px bg-[var(--text-secondary)] align-middle" />
            <button
              className="rounded border bg-[var(--bg-highlight)] px-3 py-1 hover:bg-[var(--accent-1)]/30 disabled:opacity-50"
              onClick={controlState === "idle" ? onUnifiedStart : onUnifiedStop}
              disabled={controlState === "connecting" || controlState === "starting_ant"}
            >
              {controlState === "idle" && `Start ${mode}`}
              {controlState === "connecting" &&
                (status === "connecting-previous"
                  ? `connecting previous ${mode}...`
                  : `connecting ${mode}...`)}
              {controlState === "starting_ant" && "starting ANT+..."}
              {controlState === "running" && `Stop ${mode}`}
            </button>
            <span className="mx-2 inline-block h-6 w-px bg-[var(--text-secondary)] align-middle" />
            <button
              className="rounded border bg-[var(--bg-highlight)] px-3 py-1 text-[var(--accent-2)]/80 hover:bg-[var(--accent-2)]/30 disabled:opacity-50"
              onClick={onReset}
              disabled={controlState !== "running"}
              title="Reset device and zero all values"
            >
              Reset
            </button>
          </div>

          <div className="xl:flex-auto">
            <div className="flex flex-row items-center text-xs text-[var(--text-secondary)] xl:text-sm">
              <span className="flex-auto">Status: {status}</span>
              <span className="flex-auto">ANT+: {antStatus}</span>
              <span className="flex-auto">
                HR: {hrStatus === "connected" ? `${latestHeartRate ?? "—"} bpm` : hrStatus}
              </span>
              <span className="flex-auto">wakeLock: {wakeLock.isActive ? "on" : "off"}</span>
              <span className="flex-auto">Recording: {recordingEnabled ? "on" : "off"}</span>
            </div>
          </div>
        </div>

        {/* Main dashboard with responsive layout */}
        <div id="dashboard" className="grid grid-cols-1 gap-1 md:grid-cols-2 lg:gap-3">
          <div className="flex w-full items-center justify-center md:row-span-2 md:h-dvh lg:row-span-3 lg:h-auto">
            <CircularDistanceGauge data={values} innerTicks={lapDistanceMeters} />
          </div>
          <div className="w-full md:col-span-1 lg:col-span-1">
            <ForceCurveChart stroke={currentStroke} previousStroke={previousStroke} />
          </div>
          <div className="w-full md:col-span-1">
            <TelemetryChart
              data={telemetryStream.toArray()}
              initialProperty="powerWatts"
              className="min-h-[180px] lg:min-h-[220px]"
            />
          </div>
          <div className="w-full md:col-span-2 lg:col-span-1 lg:h-auto">
            <TelemetryPanel data={values} />
          </div>
        </div>
      </div>

      <ConfigDialog isOpen={isConfigOpen} onClose={onCloseConfigDialog} title="Configuration">
        <div className="flex flex-row items-center gap-2 text-sm">
          <div className="mb-2 basis-1/3 font-medium">Lap distance</div>
          <div className="basis-2/2 items-center">
            <select
              value={lapDistanceMeters}
              onChange={(e) => setLapDistanceMeters(Number((e.target as HTMLSelectElement).value))}
              className="rounded border bg-[var(--bg)] px-2 py-1 text-sm"
            >
              <option value={500}>500m</option>
              <option value={1000}>1000m</option>
              <option value={1500}>1500m</option>
              <option value={2000}>2000m</option>
              <option value={5000}>5000m</option>
            </select>
          </div>
        </div>

        <div className="flex flex-row items-center gap-2 text-sm">
          <div className="mb-2 basis-1/3 font-medium">Recording</div>
          <div className="flex basis-2/2 items-center gap-2">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={recordingEnabled}
                onChange={(e) => setRecordingEnabled((e.target as HTMLInputElement).checked)}
                className="rounded"
              />
              <span className="text-xs">Auto-record when connected</span>
            </label>
            <button
              className="rounded border bg-[var(--accent-1)] px-2 py-1 text-xs text-white hover:bg-[var(--accent-1)]/80 disabled:opacity-50"
              onClick={onRecDownload}
              disabled={!ensureRecorder().active || !ensureRecorder().hasItems()}
              title="Download last recording as JSON"
            >
              Download
            </button>
          </div>
        </div>

        <ModeSwitch mode={mode} onModeChange={setMode} />

        <Collapsible title="ANT+ Settings">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="flex flex-col text-xs">
              Device Number
              <input
                type="number"
                value={localAntEditable.deviceNumber}
                onChange={(e) =>
                  setLocalAntEditable({
                    ...localAntEditable,
                    deviceNumber: Number((e.target as HTMLInputElement).value),
                  })
                }
                className="rounded border px-2 py-1 text-sm"
              />
            </label>

            <label className="flex flex-col text-xs">
              Manufacturer ID
              <input
                type="number"
                value={localAntEditable.manufacturerId}
                onChange={(e) =>
                  setLocalAntEditable({
                    ...localAntEditable,
                    manufacturerId: Number((e.target as HTMLInputElement).value),
                  })
                }
                className="rounded border px-2 py-1 text-sm"
              />
            </label>

            <label className="flex flex-col text-xs">
              Product ID
              <input
                type="number"
                value={localAntEditable.productId}
                onChange={(e) =>
                  setLocalAntEditable({
                    ...localAntEditable,
                    productId: Number((e.target as HTMLInputElement).value),
                  })
                }
                className="rounded border px-2 py-1 text-sm"
              />
            </label>

            <label className="flex flex-col text-xs">
              HW Revision
              <input
                type="number"
                value={localAntEditable.hwRevision}
                onChange={(e) =>
                  setLocalAntEditable({
                    ...localAntEditable,
                    hwRevision: Number((e.target as HTMLInputElement).value),
                  })
                }
                className="rounded border px-2 py-1 text-sm"
              />
            </label>

            <label className="flex flex-col text-xs">
              SW Main
              <input
                type="number"
                value={localAntEditable.swMain}
                onChange={(e) =>
                  setLocalAntEditable({
                    ...localAntEditable,
                    swMain: Number((e.target as HTMLInputElement).value),
                  })
                }
                className="rounded border px-2 py-1 text-sm"
              />
            </label>

            <label className="flex flex-col text-xs">
              SW Supplemental
              <input
                type="number"
                value={localAntEditable.swSupplemental}
                onChange={(e) =>
                  setLocalAntEditable({
                    ...localAntEditable,
                    swSupplemental: Number((e.target as HTMLInputElement).value),
                  })
                }
                className="rounded border px-2 py-1 text-sm"
              />
            </label>

            <label className="flex flex-col text-xs sm:col-span-2">
              Network Key (hex, 16 chars)
              <input
                type="text"
                value={localAntEditable.networkKeyHex}
                onChange={(e) =>
                  setLocalAntEditable({
                    ...localAntEditable,
                    networkKeyHex: (e.target as HTMLInputElement).value,
                  })
                }
                className="rounded border px-2 py-1 font-mono text-sm"
                placeholder="0000000000000000"
              />
            </label>
          </div>

          <div className="mt-3 flex gap-2">
            <button
              className="rounded border bg-[var(--accent-1)] px-3 py-1 text-xs text-white hover:bg-[var(--accent-1)]/80 disabled:opacity-50"
              onClick={() => {
                try {
                  saveAntClientConfig(localAntEditable);
                  // update runtime antConfig used when starting broadcaster
                  setAntConfig({
                    ...localAntEditable,
                    networkKey: hexStringToUint8Array(localAntEditable.networkKeyHex),
                  } as any);
                  appendLog("ANT+ configuration saved");
                } catch (err) {
                  appendErrorLog(
                    "Failed to save ANT+ config: " + ((err as any)?.message ?? String(err)),
                  );
                }
              }}
            >
              Save ANT+ Settings
            </button>

            <button
              className="rounded border px-3 py-1 text-xs"
              onClick={() => {
                setLocalAntEditable(DEFAULT_ANT_CLIENT_CONFIG);
              }}
            >
              Reset to Defaults
            </button>
          </div>
        </Collapsible>
      </ConfigDialog>
    </>
  );
}

export default App;
