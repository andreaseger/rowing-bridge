import { describe, expect, test } from "bun:test";

import { BridgeController, type AntBroadcasterLike, type BridgeDeps } from "./bridge";
import type { RowerMode } from "./settings";

import type { UnifiedRowingClient } from "@/features";
import type { AntBroadcasterState, AntConfig } from "@/features/ant/types";
import type { RowingClientCallbacks } from "@/features/common";

const CONFIG = {
  deviceNumber: 1,
  manufacturerId: 1,
  productId: 1,
  hwRevision: 1,
  swMain: 1,
  swSupplemental: 1,
  networkKey: new Uint8Array(8),
} satisfies AntConfig;

class FakeClient implements UnifiedRowingClient {
  isConnected = false;
  stopCalls = 0;
  constructor(
    readonly mode: RowerMode,
    readonly callbacks: RowingClientCallbacks,
    private readonly opts: { failConnect?: unknown; failStop?: boolean } = {},
  ) {}
  async connect() {
    if (this.opts.failConnect) throw this.opts.failConnect;
    this.isConnected = true;
    this.callbacks.onStatus?.("connected");
  }
  async disconnect() {
    this.isConnected = false;
    this.callbacks.onStatus?.("disconnected");
  }
  async start() {}
  async stop() {
    this.stopCalls++;
    if (this.opts.failStop) throw new Error("GATT operation failed");
  }
  async reset() {}
  emit(distanceMeters: number, strokeCount: number, timestampMs: number) {
    this.callbacks.onTelemetry?.({
      timestampMs,
      distanceMeters,
      strokeCount,
      strokeRateSpm: 22,
      powerWatts: 120,
      paceSecondsPer500m: 130,
    });
  }
}

class FakeBroadcaster implements AntBroadcasterLike {
  status: AntBroadcasterState["status"] = "disconnected";
  connectCalls = 0;
  startCalls = 0;
  stopCalls = 0;
  failConnect: unknown = null;
  /** when set, connect() waits for it */
  connectGate: Promise<void> | null = null;
  private listeners = new Set<(s: AntBroadcasterState) => void>();
  private set(status: AntBroadcasterState["status"]) {
    this.status = status;
    for (const l of this.listeners) l(this.getState());
  }
  async connect() {
    this.connectCalls++;
    if (this.connectGate) await this.connectGate;
    if (this.failConnect) throw this.failConnect;
    this.set("connected");
  }
  async start(config: AntConfig) {
    this.startCalls++;
    if (this.status !== "connected") await this.connect();
    void config;
    this.set("broadcasting");
  }
  async stop() {
    this.stopCalls++;
    this.set("disconnected");
  }
  updateTelemetry() {}
  onStatusChange(l: (s: AntBroadcasterState) => void) {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
  getState(): AntBroadcasterState {
    return {
      status: this.status,
      deviceInfo: null,
      lastBroadcast: null,
      errorMessage: null,
      config: null,
    };
  }
}

function setup(
  opts: {
    permitted?: boolean;
    clientOpts?: ConstructorParameters<typeof FakeClient>[2];
  } = {},
) {
  const clients: FakeClient[] = [];
  const broadcaster = new FakeBroadcaster();
  let permitted = opts.permitted ?? false;
  let broadcastersCreated = 0;
  const deps: BridgeDeps = {
    createClient: (mode, callbacks) => {
      const c = new FakeClient(mode, callbacks, opts.clientOpts);
      clients.push(c);
      return c;
    },
    createBroadcaster: async () => {
      broadcastersCreated++;
      return broadcaster;
    },
    findPermittedAnt: async () => (permitted ? {} : null),
    getAntConfig: async () => CONFIG,
    usbSupported: () => true,
    wakeLock: { enable: async () => {}, disable: async () => {} },
  };
  const bridge = new BridgeController(deps);
  return {
    bridge,
    clients,
    broadcaster,
    permit: () => (permitted = true),
    created: () => broadcastersCreated,
  };
}

describe("BridgeController", () => {
  test("permitted dongle shows ANT+ ready on init", async () => {
    const { bridge } = setup({ permitted: true });
    await bridge.init();
    expect(bridge.getState().antStatus).toBe("ready");
  });

  test("cancelled ANT+ setup leaves the button usable", async () => {
    const { bridge, broadcaster } = setup();
    await bridge.init();
    expect(bridge.getState().antStatus).toBe("none");
    broadcaster.failConnect = Object.assign(new Error("No device selected."), {
      name: "NotFoundError",
    });
    await bridge.prepareAnt();
    expect(bridge.getState().antStatus).toBe("none");
    expect(bridge.getState().antMessage).toBeNull();
    broadcaster.failConnect = null;
    await bridge.prepareAnt();
    expect(bridge.getState().antStatus).toBe("connected");
    expect(broadcaster.connectCalls).toBe(2);
  });

  test("full session: start, stop, finish, new session without re-prompting", async () => {
    const { bridge, clients, broadcaster, created } = setup({ permitted: true });
    await bridge.init();
    await bridge.start({ mode: "smartrow", recordingEnabled: true });
    expect(bridge.getState().phase).toBe("live");
    expect(bridge.getState().antStatus).toBe("broadcasting");

    const c = clients[0]!;
    c.callbacks.onEvent?.("RX: a0000000000   A1");
    c.emit(0, 0, 1000);
    c.emit(4, 1, 2000);
    c.emit(40, 4, 12000);
    expect(bridge.getTracker()!.live().distanceM).toBe(40);

    await bridge.stop();
    const s = bridge.getState();
    expect(s.phase).toBe("finished");
    expect(s.snapshot?.totals.distanceM).toBe(40);
    expect(s.hasRecording).toBe(true);
    expect(s.rowerStatus).toBe("idle");
    expect(s.antStatus).toBe("ready");
    expect(broadcaster.stopCalls).toBe(1);
    expect(bridge.exportRecording()?.filename).toContain("smartrow-raw-");

    // frames after stop don't change the frozen session
    c.emit(80, 8, 20000);
    expect(bridge.getState().snapshot?.totals.distanceM).toBe(40);

    await bridge.newSession();
    expect(bridge.getState().phase).toBe("setup");
    await bridge.start({ mode: "smartrow", recordingEnabled: false });
    expect(bridge.getState().antStatus).toBe("broadcasting");
    expect(created()).toBe(1);
    await bridge.stop();
    expect(bridge.getState().hasRecording).toBe(false);
  });

  test("stop reaches idle even if the rower client's stop throws", async () => {
    const { bridge } = setup({ clientOpts: { failStop: true } });
    await bridge.start({ mode: "ftms", recordingEnabled: false });
    await bridge.stop();
    expect(bridge.getState().phase).toBe("finished");
    expect(bridge.getState().rowerStatus).toBe("idle");
    expect(bridge.getState().tearingDown).toBe(false);
  });

  test("mode change after the first session uses a new client of the new mode", async () => {
    const { bridge, clients } = setup();
    await bridge.start({ mode: "smartrow", recordingEnabled: false });
    await bridge.stop();
    await bridge.newSession();
    await bridge.start({ mode: "ftms", recordingEnabled: false });
    expect(clients.map((c) => c.mode)).toEqual(["smartrow", "ftms"]);
    expect(bridge.getState().mode).toBe("ftms");
  });

  test("failed rower connection returns to setup with an error", async () => {
    const { bridge } = setup({ clientOpts: { failConnect: new Error("GATT Server is down") } });
    await bridge.start({ mode: "smartrow", recordingEnabled: false });
    expect(bridge.getState().phase).toBe("setup");
    expect(bridge.getState().error).toContain("GATT Server is down");
  });

  test("start while the ANT+ dongle is still opening waits for it and broadcasts", async () => {
    const { bridge, broadcaster } = setup({ permitted: true });
    await bridge.init();
    let open!: () => void;
    broadcaster.connectGate = new Promise<void>((r) => (open = r));
    const preparing = bridge.prepareAnt();
    await Promise.resolve();
    expect(bridge.getState().antStatus).toBe("connecting");
    const starting = bridge.start({ mode: "smartrow", recordingEnabled: false });
    await new Promise((r) => setTimeout(r, 0));
    open();
    await Promise.all([preparing, starting]);
    expect(bridge.getState().phase).toBe("live");
    expect(bridge.getState().antStatus).toBe("broadcasting");
    expect(broadcaster.startCalls).toBe(1);
  });

  test("ANT+ start failure does not prevent rowing", async () => {
    const { bridge, broadcaster } = setup({ permitted: true });
    await bridge.init();
    broadcaster.failConnect = new Error("Unable to claim interface");
    await bridge.start({ mode: "smartrow", recordingEnabled: false });
    expect(bridge.getState().phase).toBe("live");
    expect(bridge.getState().antStatus).toBe("error");
  });
});
