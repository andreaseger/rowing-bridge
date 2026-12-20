import { getAntConfig } from "./config";
import { Recorder } from "./recorder";
import { SessionTracker } from "./session/tracker";
import type { SessionSnapshot } from "./session/types";
import type { RowerMode } from "./settings";
import { WakeLockManager } from "./wake-lock";

import {
  AntFeBroadcaster,
  createUsbAdapter,
  findPermittedAntDevice,
  FtmsClient,
  SmartRowClient,
  type ForceCurveStroke,
  type Telemetry,
  type UnifiedRowingClient,
} from "@/features";
import type { AntBroadcasterState, AntConfig } from "@/features/ant/types";
import type { BluetoothStatus, RowingClientCallbacks } from "@/features/common";

export type Phase = "setup" | "connecting" | "live" | "finished";

/**
 * - unsupported: no WebUSB
 * - none: no dongle permitted yet (needs the ANT+ button)
 * - ready: dongle permitted, will be opened on start
 * - connecting / connected (opened) / broadcasting
 * - error: setup failed or dongle lost
 */
export type AntUiStatus =
  | "unsupported"
  | "none"
  | "ready"
  | "connecting"
  | "connected"
  | "broadcasting"
  | "error";

export type RowerUiStatus = BluetoothStatus;

export type BridgeState = {
  phase: Phase;
  mode: RowerMode;
  rowerStatus: RowerUiStatus;
  antStatus: AntUiStatus;
  antMessage: string | null;
  /** the running (or last) session records raw frames */
  recording: boolean;
  /** a recording with data can be downloaded */
  hasRecording: boolean;
  wakeLock: boolean;
  error: string | null;
  snapshot: SessionSnapshot | null;
  /** stopping clients / dongle after the finish screen appeared */
  tearingDown: boolean;
};

/** The subset of AntFeBroadcaster the bridge uses */
export type AntBroadcasterLike = Pick<
  AntFeBroadcaster,
  "connect" | "start" | "stop" | "updateTelemetry" | "onStatusChange" | "getState"
>;

export type BridgeDeps = {
  createClient(mode: RowerMode, callbacks: RowingClientCallbacks): UnifiedRowingClient;
  createBroadcaster(): Promise<AntBroadcasterLike>;
  findPermittedAnt(): Promise<unknown | null>;
  getAntConfig(): Promise<AntConfig>;
  usbSupported(): boolean;
  wakeLock?: { enable(): Promise<void>; disable(): Promise<void> };
};

export const defaultBridgeDeps = (): BridgeDeps => ({
  createClient: (mode, callbacks) =>
    mode === "smartrow" ? new SmartRowClient(callbacks) : new FtmsClient(callbacks),
  createBroadcaster: async () =>
    new AntFeBroadcaster(await createUsbAdapter({ implementation: "webusb" })),
  findPermittedAnt: findPermittedAntDevice,
  getAntConfig,
  usbSupported: () => typeof navigator !== "undefined" && "usb" in navigator,
});

export type StartOptions = { mode: RowerMode; recordingEnabled: boolean };

function errorMessage(e: unknown): string {
  if (e instanceof Error) return e.message;
  return String(e);
}

function isUserCancel(e: unknown): boolean {
  const name = (e as { name?: string })?.name;
  const msg = errorMessage(e);
  return name === "NotFoundError" || /no device selected|cancel/i.test(msg);
}

/**
 * Owns the rower client, ANT+ broadcaster, recorder, session tracker and wake
 * lock for the app. UI state changes go through a tiny store (subscribe /
 * getState); high-rate telemetry never touches it — the UI polls the tracker.
 */
export class BridgeController {
  private state: BridgeState;
  private readonly listeners = new Set<() => void>();
  private readonly deps: BridgeDeps;
  private readonly wakeLock: { enable(): Promise<void>; disable(): Promise<void> };

  private client: UnifiedRowingClient | null = null;
  private broadcaster: AntBroadcasterLike | null = null;
  private broadcasterUnsub: (() => void) | null = null;
  private tracker: SessionTracker | null = null;
  private recorder: Recorder | null = null;
  private teardown: Promise<void> | null = null;
  private antPrep: Promise<void> | null = null;

  constructor(deps: BridgeDeps = defaultBridgeDeps(), initial: { mode?: RowerMode } = {}) {
    this.deps = deps;
    this.wakeLock =
      deps.wakeLock ?? new WakeLockManager((active) => this.setState({ wakeLock: active }));
    this.state = {
      phase: "setup",
      mode: initial.mode ?? "smartrow",
      rowerStatus: "idle",
      antStatus: deps.usbSupported() ? "none" : "unsupported",
      antMessage: null,
      recording: false,
      hasRecording: false,
      wakeLock: false,
      error: null,
      snapshot: null,
      tearingDown: false,
    };
  }

  // ---- store -------------------------------------------------------------

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly getState = (): BridgeState => this.state;

  private setState(patch: Partial<BridgeState>): void {
    let changed = false;
    for (const k of Object.keys(patch) as (keyof BridgeState)[]) {
      if (this.state[k] !== patch[k]) changed = true;
    }
    if (!changed) return;
    this.state = { ...this.state, ...patch };
    for (const l of this.listeners) l();
  }

  /** The running session's tracker (null on the setup screen) */
  getTracker(): SessionTracker | null {
    return this.tracker;
  }

  // ---- ANT+ --------------------------------------------------------------

  /** Check (without a user gesture) whether the dongle is already permitted */
  async init(): Promise<void> {
    await this.refreshAntPermission();
  }

  private async refreshAntPermission(): Promise<void> {
    if (!this.deps.usbSupported()) {
      this.setState({ antStatus: "unsupported" });
      return;
    }
    const busy = ["connecting", "connected", "broadcasting"] as AntUiStatus[];
    if (busy.includes(this.state.antStatus)) return;
    const device = await this.deps.findPermittedAnt().catch(() => null);
    if (busy.includes(this.state.antStatus)) return;
    this.setState({ antStatus: device ? "ready" : "none" });
  }

  private async ensureBroadcaster(): Promise<AntBroadcasterLike> {
    if (!this.broadcaster) {
      const b = await this.deps.createBroadcaster();
      this.broadcaster = b;
      this.broadcasterUnsub = b.onStatusChange((s) => this.onAntStatus(s));
    }
    return this.broadcaster;
  }

  private onAntStatus(s: AntBroadcasterState): void {
    switch (s.status) {
      case "broadcasting":
        this.setState({ antStatus: "broadcasting", antMessage: null });
        break;
      case "connected":
        this.setState({ antStatus: "connected", antMessage: null });
        break;
      case "error":
        this.setState({ antStatus: "error", antMessage: s.errorMessage });
        break;
      case "disconnected":
        // expected while (re)connecting and after stop; unexpected while live
        if (this.state.phase === "live" && this.state.antStatus === "broadcasting") {
          this.setState({ antStatus: "error", antMessage: "ANT+ dongle disconnected" });
        }
        break;
    }
  }

  /**
   * ANT+ button: pick (first time: permission prompt) and open the dongle.
   * Failing or cancelling leaves the button usable.
   */
  async prepareAnt(): Promise<void> {
    const { antStatus, phase } = this.state;
    if (phase !== "setup" || antStatus === "connecting" || antStatus === "connected") return;
    if (antStatus === "unsupported") return;
    this.setState({ antStatus: "connecting", antMessage: null });
    this.antPrep = this.openAnt().finally(() => (this.antPrep = null));
    await this.antPrep;
  }

  private async openAnt(): Promise<void> {
    try {
      const config = await this.deps.getAntConfig();
      const b = await this.ensureBroadcaster();
      await b.connect(config);
      this.setState({ antStatus: "connected", antMessage: null });
    } catch (e) {
      const permitted = await this.deps.findPermittedAnt().catch(() => null);
      this.setState({
        antStatus: permitted ? "ready" : "none",
        antMessage: isUserCancel(e) ? null : `ANT+ setup failed: ${errorMessage(e)}`,
      });
    }
  }

  // ---- session -----------------------------------------------------------

  setMode(mode: RowerMode): void {
    if (this.state.phase !== "setup") return;
    this.setState({ mode });
  }

  async start(opts: StartOptions): Promise<void> {
    if (this.state.phase !== "setup") return;
    if (this.teardown) await this.teardown;

    const mode = opts.mode;
    const tracker = new SessionTracker({ source: mode });
    const recorder = new Recorder({ label: mode });
    this.tracker = tracker;
    this.recorder = recorder;
    this.setState({
      phase: "connecting",
      mode,
      error: null,
      snapshot: null,
      recording: opts.recordingEnabled,
      hasRecording: false,
    });

    // A fresh client per session: the mode may have changed since the last one
    const client: UnifiedRowingClient = this.deps.createClient(mode, {
      onStatus: (s) => {
        if (this.client === client) this.setState({ rowerStatus: s });
      },
      onTelemetry: (t: Telemetry) => {
        if (this.client !== client) return;
        tracker.ingest(t);
        this.broadcaster?.updateTelemetry(t);
      },
      onForceCurve: (fc: ForceCurveStroke) => {
        if (this.client === client) tracker.ingestForceCurve(fc);
      },
      onEvent: (line: string) => recorder.record(line),
      onError: (e: unknown) => console.error("Rower error:", e),
    });
    this.client = client;

    try {
      await client.connect();
      await client.start();
    } catch (e) {
      this.client = null;
      this.tracker = null;
      this.recorder = null;
      try {
        await client.disconnect();
      } catch {}
      this.setState({
        phase: "setup",
        rowerStatus: "idle",
        recording: false,
        error: isUserCancel(e) ? null : `Rower connection failed: ${errorMessage(e)}`,
      });
      return;
    }

    if (opts.recordingEnabled) recorder.start();

    // the ANT+ button may have been tapped just before start: let it finish
    if (this.antPrep) await this.antPrep;

    // ANT+ is optional: a failure only turns its light red
    const { antStatus } = this.state;
    if (antStatus === "ready" || antStatus === "connected" || antStatus === "error") {
      try {
        const config = await this.deps.getAntConfig();
        const b = await this.ensureBroadcaster();
        await b.start(config);
        this.setState({ antStatus: "broadcasting", antMessage: null });
      } catch (e) {
        this.setState({ antStatus: "error", antMessage: `ANT+ start failed: ${errorMessage(e)}` });
      }
    }

    this.setState({ phase: "live" });
    try {
      await this.wakeLock.enable();
    } catch {}
  }

  /**
   * End the session: freeze the snapshot and show the finish screen right
   * away, then stop the rower, ANT+ (sends FE FINISHED, releases the dongle),
   * recorder and wake lock.
   */
  async stop(): Promise<void> {
    if (this.state.phase !== "live") return;
    const tracker = this.tracker;
    const recorder = this.recorder;
    const client = this.client;
    const snapshot = tracker ? tracker.finish() : null;
    if (recorder?.active) recorder.stop();
    this.client = null;

    this.setState({
      phase: "finished",
      snapshot,
      hasRecording: this.state.recording && !!recorder?.hasItems(),
      tearingDown: true,
    });

    this.teardown = (async () => {
      if (client) {
        try {
          await client.stop();
        } catch (e) {
          console.warn("Rower stop failed:", e);
        }
        try {
          await client.disconnect();
        } catch {}
      }
      this.setState({ rowerStatus: "idle" });
      if (this.broadcaster) {
        try {
          await this.broadcaster.stop();
        } catch (e) {
          console.warn("ANT+ stop failed:", e);
        }
        this.setState({ antStatus: "none" });
      }
      try {
        await this.wakeLock.disable();
      } catch {}
      await this.refreshAntPermission();
    })().finally(() => {
      this.teardown = null;
      this.setState({ tearingDown: false });
    });
    await this.teardown;
  }

  /** Finish screen → setup, ready to start again (dongle stays permitted). */
  async newSession(): Promise<void> {
    if (this.state.phase !== "finished") return;
    if (this.teardown) await this.teardown;
    this.tracker = null;
    this.recorder = null;
    this.setState({
      phase: "setup",
      snapshot: null,
      hasRecording: false,
      recording: false,
      error: null,
    });
  }

  /** Raw recording of the last session as a downloadable file */
  exportRecording(): { filename: string; mime: string; content: Uint8Array } | null {
    if (!this.recorder || !this.recorder.hasItems()) return null;
    return this.recorder.export();
  }

  downloadRecording(): void {
    const rec = this.exportRecording();
    if (!rec) return;
    const blob = new Blob([rec.content as unknown as ArrayBuffer], { type: rec.mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = rec.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /** Page unload / unmount */
  async dispose(): Promise<void> {
    const client = this.client;
    this.client = null;
    try {
      await client?.disconnect();
    } catch {}
    try {
      await this.broadcaster?.stop();
    } catch {}
    this.broadcasterUnsub?.();
    try {
      await this.wakeLock.disable();
    } catch {}
  }
}
