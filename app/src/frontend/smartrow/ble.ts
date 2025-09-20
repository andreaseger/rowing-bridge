import { FRAMES } from "./frames";
import { mapSmartRowToTelemetry } from "./map";
import {
  INITIAL_VALUES,
  type SmartRowValues,
  parseSmartRowEvent,
  parseV3Decrypt,
  calculateKeylockResponse,
} from "./parser";

const SERVICE_UUID = "00001234-0000-1000-8000-00805f9b34fb";
const CHAR_UUID_WRITE = "00001235-0000-1000-8000-00805f9b34fb";
const CHAR_UUID_DATA = "00001236-0000-1000-8000-00805f9b34fb";

const BYTE_PING = 0x24; // heartbeat
const RESET_SEQUENCE = [13, 86, 64, 13];

export type SmartRowCallbacks = {
  onUpdate?: (values: SmartRowValues) => void;
  onTelemetry?: (payload: ReturnType<typeof mapSmartRowToTelemetry>) => void;
  onEvent?: (text: string) => void;
  onStatus?: (status: string) => void;
  onError?: (err: unknown) => void;
};

export class SmartRowClient {
  private device: any | null = null;
  private server: any | null = null;
  private writeChar: any | null = null;
  private dataChar: any | null = null;
  private hbTimer: any = null;
  private smartRowV3: boolean | null = null;
  private halted: boolean = true;
  private values: SmartRowValues = { ...INITIAL_VALUES };
  private callbacks: SmartRowCallbacks;
  private reconnecting: boolean = false;
  private reconnectAttempt: number = 0;
  private sessionStartMs: number | null = null;

  constructor(callbacks: SmartRowCallbacks = {}) {
    this.callbacks = callbacks;
  }

  async connect(): Promise<void> {
    try {
      this.emitStatus("requesting-device");
      this.device = await (navigator as any).bluetooth.requestDevice({
        filters: [{ namePrefix: "SmartRow" }],
        optionalServices: [SERVICE_UUID],
      });

      this.device.addEventListener("gattserverdisconnected", () => this.disconnect());

      // Try a few times because initial GATT connect can be flaky on some stacks
      let lastError: unknown = null;
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          this.emitStatus("connecting");
          this.server = await this.device.gatt!.connect();

          const service = await this.server.getPrimaryService(SERVICE_UUID);
          this.writeChar = await service.getCharacteristic(CHAR_UUID_WRITE);
          this.dataChar = await service.getCharacteristic(CHAR_UUID_DATA);

          await this.dataChar.startNotifications();
          this.dataChar.addEventListener("characteristicvaluechanged", (evt: Event) =>
            this.onNotify(evt as any),
          );

          this.smartRowV3 = null;
          this.halted = true;
          this.values = { ...INITIAL_VALUES };
          this.sessionStartMs = null;
          this.emitStatus("connected");

          this.startHeartbeat();
          // delayed reset as in PoC
          setTimeout(() => this.sendReset().catch((e) => this.emitError(e)), 3000);
          lastError = null;
          break;
        } catch (e) {
          lastError = e;
          this.emitError(e);
          // small backoff before retrying
          await new Promise((r) => setTimeout(r, 200 * attempt));
        }
      }

      if (lastError) {
        throw lastError;
      }
    } catch (e) {
      this.emitError(e);
      await this.disconnect();
      throw e;
    }
  }

  async disconnect(): Promise<void> {
    try {
      this.stopHeartbeat();
      if (this.dataChar) {
        try {
          await this.dataChar.stopNotifications();
        } catch {}
      }
      if (this.device?.gatt?.connected) {
        await this.device.gatt.disconnect();
      }
    } finally {
      this.device = null;
      this.server = null;
      this.writeChar = null;
      this.dataChar = null;
      this.emitStatus("disconnected");
    }
  }

  private startHeartbeat() {
    if (this.hbTimer) return;
    this.hbTimer = setInterval(
      () => this.sendByte(BYTE_PING).catch((e) => this.emitError(e)),
      1000,
    );
  }

  private stopHeartbeat() {
    if (this.hbTimer) clearInterval(this.hbTimer);
    this.hbTimer = null;
  }

  private async sendReset() {
    for (const b of RESET_SEQUENCE) {
      await this.sendByte(b);
      await new Promise((r) => setTimeout(r, 20));
    }
  }

  private async sendByte(b: number) {
    if (!this.writeChar) throw new Error("Write characteristic not ready");
    await this.writeChar.writeValue(new Uint8Array([b]));
  }

  private async onNotify(evt: { target: { value: DataView } }) {
    try {
      const dv = evt.target.value;
      const u8 = new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength);
      const text = new TextDecoder("ascii").decode(u8);
      if (this.sessionStartMs == null) this.sessionStartMs = Date.now();
      this.emitEvent("RX: " + text);
      this.handleEvent(text);
    } catch (e) {
      this.emitError(e);
    }
  }

  private async handleEvent(raw: string) {
    if (raw.includes("V3.00")) {
      this.smartRowV3 = true;
      await this.safeSend0x23();
      return;
    }
    if (raw.includes("KEYLOCK")) {
      this.smartRowV3 = true;
      const resp = calculateKeylockResponse(raw);
      await this.writeChar!.writeValue(new Uint8Array(resp));
      return;
    }

    const event = this.smartRowV3 ? parseV3Decrypt(raw) : raw;
    // halt detection
    if (event[0] === FRAMES.FORCE_MESSAGE) {
      this.halted = event.includes("!");
    }
    const nowMs = Date.now();
    const startMs = this.sessionStartMs ?? nowMs;
    this.values = parseSmartRowEvent(event, this.values, {
      halted: this.halted,
      startMs,
      nowMs,
    });
    this.callbacks.onUpdate?.(this.values);
    // Prepare telemetry payload for future WS streaming
    const telemetry = mapSmartRowToTelemetry(this.values);
    this.callbacks.onTelemetry?.(telemetry);
    this.emitEvent("telemetry: " + JSON.stringify(telemetry));
  }

  private async safeSend0x23() {
    try {
      await this.sendByte(0x23);
    } catch {}
  }

  private emitEvent(text: string) {
    this.callbacks.onEvent?.(text);
  }
  private emitStatus(text: string) {
    this.callbacks.onStatus?.(text);
  }
  private emitError(err: unknown) {
    this.callbacks.onError?.(err);
  }

  // Auto-reconnect helpers
  async enableReconnect() {
    this.reconnecting = true;
    this.reconnectAttempt = 0;
    await this.tryReconnectLoop();
  }

  disableReconnect() {
    this.reconnecting = false;
  }

  private async tryReconnectLoop() {
    while (this.reconnecting) {
      try {
        const devices = await (navigator as any).bluetooth.getDevices?.();
        const dev = Array.isArray(devices)
          ? devices.find((d: any) => d.name && String(d.name).startsWith("SmartRow"))
          : null;
        if (dev) {
          this.device = dev;
          this.emitStatus("reconnecting");
          this.server = await dev.gatt.connect();
          const service = await this.server.getPrimaryService(SERVICE_UUID);
          this.writeChar = await service.getCharacteristic(CHAR_UUID_WRITE);
          this.dataChar = await service.getCharacteristic(CHAR_UUID_DATA);
          await this.dataChar.startNotifications();
          this.dataChar.addEventListener("characteristicvaluechanged", (evt: Event) =>
            this.onNotify(evt as any),
          );
          this.emitStatus("reconnected");
          this.reconnectAttempt = 0;
          return;
        }
      } catch (e) {
        this.emitError(e);
      }
      this.reconnectAttempt++;
      const delayMs = Math.min(30000, 1000 * Math.pow(2, this.reconnectAttempt));
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}
