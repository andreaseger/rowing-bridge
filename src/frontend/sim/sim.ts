/**
 * DEV ONLY: run the real app without hardware.
 *
 *   http://localhost:3000/?sim            replay a SmartRow recording in real time
 *   http://localhost:3000/?sim=10         … 10× faster (the app clock runs 10× too)
 *   &rec=2025-10-08                       pick a recording from src/tests/recordings by name
 *   &noant                                no simulated ANT+ dongle
 *
 * Fakes navigator.bluetooth (a "SmartRow" whose notifications replay the raw
 * recording) and navigator.usb (an ANT stick that accepts every transfer), so
 * the frames go through the real SmartRowClient → parser → tracker → ANT+ path.
 * Only imported behind `import.meta.env.DEV`, so neither this module nor the
 * fixtures end up in production builds.
 */
import type { Recording } from "../recorder";

const RECORDINGS = import.meta.glob<Recording>("../../tests/recordings/smartrow-*.json", {
  import: "default",
});

const DEFAULT_RECORDING = "2025-10-06";
const DATA_CHAR = "00001236";

/**
 * Virtual clock for Date.now(): runs `speed`× faster, but never ahead of the
 * replayed frames (browsers clamp short timers, so delivery can lag), so
 * timestamps, elapsed time and averages match the recording.
 */
class SimClock {
  private readonly realNow = Date.now.bind(Date);
  private readonly base = this.realNow();
  private anchorVirtual = 0;
  private anchorReal = this.realNow();
  private cap = Infinity;
  private last = 0;

  constructor(readonly speed: number) {
    Date.now = () => this.now();
  }

  /** virtual ms since install, monotonic */
  elapsed(): number {
    const v = Math.min(
      this.cap,
      this.anchorVirtual + (this.realNow() - this.anchorReal) * this.speed,
    );
    this.last = Math.max(this.last, v);
    return this.last;
  }

  now(): number {
    return Math.round(this.base + this.elapsed());
  }

  /** a frame due at virtual time `at` is being delivered; the next one is due at `next` */
  frame(at: number, next: number): void {
    this.anchorVirtual = Math.max(this.last, at);
    this.anchorReal = this.realNow();
    this.cap = Math.max(this.anchorVirtual, next);
  }

  /** no replay running: free-running clock */
  release(): void {
    this.anchorVirtual = this.elapsed();
    this.anchorReal = this.realNow();
    this.cap = Infinity;
  }

  realMs(): number {
    return this.realNow();
  }
}

function fakeCharacteristic(uuid: string, rec: Recording, clock: SimClock) {
  const listeners = new Set<(ev: unknown) => void>();
  let pump: ReturnType<typeof setInterval> | null = null;
  const encoder = new TextEncoder();
  const stop = () => {
    if (pump) clearInterval(pump);
    pump = null;
    clock.release();
  };
  return {
    uuid,
    async startNotifications() {
      if (!uuid.startsWith(DATA_CHAR)) return this;
      stop();
      const items = rec.items;
      const t0 = items[0]?.t ?? 0;
      const virtualStart = clock.elapsed() + 300;
      const realStart = clock.realMs() + 300 / clock.speed;
      let i = 0;
      // deliver every frame that is due, each with the clock set to its own time
      pump = setInterval(() => {
        const due = t0 + (clock.realMs() - realStart) * clock.speed;
        while (i < items.length && items[i]!.t <= due) {
          const it = items[i++]!;
          const next = items[i]?.t ?? it.t;
          clock.frame(virtualStart + it.t - t0, virtualStart + next - t0);
          const bytes = encoder.encode(it.d);
          const ev = { target: { value: new DataView(bytes.buffer) } };
          for (const l of listeners) l(ev);
        }
        if (i >= items.length) stop();
      }, 20);
      return this;
    },
    async stopNotifications() {
      stop();
      return this;
    },
    addEventListener(name: string, l: (ev: unknown) => void) {
      if (name === "characteristicvaluechanged") listeners.add(l);
    },
    removeEventListener(_name: string, l: (ev: unknown) => void) {
      listeners.delete(l);
    },
    async writeValue() {},
    async writeValueWithoutResponse() {},
  };
}

function installBluetooth(rec: Recording, clock: SimClock): void {
  const deviceListeners = new Set<() => void>();
  const chars = new Map<string, ReturnType<typeof fakeCharacteristic>>();
  const device = {
    id: "sim-smartrow",
    name: "SmartRow (simulated)",
    addEventListener(name: string, l: () => void) {
      if (name === "gattserverdisconnected") deviceListeners.add(l);
    },
    removeEventListener(_name: string, l: () => void) {
      deviceListeners.delete(l);
    },
    gatt: {
      connected: false,
      async connect() {
        this.connected = true;
        return {
          connected: true,
          device,
          async getPrimaryService() {
            return {
              async getCharacteristic(uuid: string) {
                const c = fakeCharacteristic(uuid, rec, clock);
                chars.set(uuid, c);
                return c;
              },
            };
          },
          disconnect: () => device.gatt.disconnect(),
        };
      },
      disconnect() {
        for (const c of chars.values()) void c.stopNotifications();
        if (!this.connected) return;
        this.connected = false;
        for (const l of deviceListeners) l();
      },
    },
  };
  Object.defineProperty(navigator, "bluetooth", {
    configurable: true,
    value: {
      async requestDevice() {
        return device;
      },
      async getDevices() {
        return [];
      },
    },
  });
}

function installUsb(withDongle: boolean): void {
  const configuration = {
    configurationValue: 1,
    interfaces: [
      {
        interfaceNumber: 0,
        alternates: [
          {
            alternateSetting: 0,
            endpoints: [
              { direction: "in", type: "bulk", endpointNumber: 1 },
              { direction: "out", type: "bulk", endpointNumber: 1 },
            ],
          },
        ],
      },
    ],
  };
  const dongle = {
    vendorId: 0x0fcf,
    productId: 0x1008,
    productName: "ANT USB-m Stick (simulated)",
    opened: false,
    configuration: null as typeof configuration | null,
    async open() {
      this.opened = true;
    },
    async close() {
      this.opened = false;
    },
    async selectConfiguration() {
      this.configuration = configuration;
    },
    async claimInterface() {},
    async releaseInterface() {},
    async selectAlternateInterface() {},
    async transferOut(_ep: number, data: ArrayBuffer) {
      return { status: "ok", bytesWritten: data.byteLength };
    },
    transferIn() {
      return new Promise((resolve) =>
        setTimeout(() => resolve({ status: "ok", data: new DataView(new ArrayBuffer(0)) }), 500),
      );
    },
  };
  Object.defineProperty(navigator, "usb", {
    configurable: true,
    value: {
      async getDevices() {
        return withDongle ? [dongle] : [];
      },
      async requestDevice() {
        if (!withDongle) throw new DOMException("No device selected.", "NotFoundError");
        return dongle;
      },
      addEventListener() {},
      removeEventListener() {},
    },
  });
}

/** Installs the fakes; returns a short note for the setup screen */
export async function installSimulation(params: URLSearchParams): Promise<string> {
  const speed = Math.min(100, Math.max(0.1, Number(params.get("sim")) || 1));
  const want = params.get("rec") ?? DEFAULT_RECORDING;
  const key =
    Object.keys(RECORDINGS).find((k) => k.includes(want)) ??
    Object.keys(RECORDINGS).find((k) => k.includes(DEFAULT_RECORDING))!;
  const rec = await RECORDINGS[key]!();
  installBluetooth(rec, new SimClock(speed));
  installUsb(!params.has("noant"));
  const name = key
    .split("/")
    .pop()!
    .replace(/\.json$/, "");
  console.info(`[sim] replaying ${name} at ${speed}×`);
  return `Simulation: ${name} at ${speed}×`;
}
