import { FRAMES } from "./frames";
import { mapSmartRowToTelemetry } from "./map";
import {
  INITIAL_VALUES,
  type SmartRowValues,
  parseSmartRowEvent,
  parseV3Decrypt,
  calculateKeylockResponse,
} from "./parser";
import {
  BluetoothRowingClientBase,
  type RowingClientCallbacks,
  type BluetoothDeviceConfig,
  type GattServiceConfig,
  type UnifiedRowingClient,
} from "../common";

const SERVICE_UUID = "00001234-0000-1000-8000-00805f9b34fb";
const CHAR_UUID_WRITE = "00001235-0000-1000-8000-00805f9b34fb";
const CHAR_UUID_DATA = "00001236-0000-1000-8000-00805f9b34fb";

const BYTE_PING = 0x24; // heartbeat
const RESET_SEQUENCE = [13, 86, 64, 13];

export type SmartRowCallbacks = RowingClientCallbacks;

export class SmartRowClient extends BluetoothRowingClientBase implements UnifiedRowingClient {
  private hbTimer: any = null;
  private smartRowV3: boolean | null = null;
  private halted: boolean = true;
  private values: SmartRowValues = { ...INITIAL_VALUES };
  private sessionStartMs: number | null = null;

  constructor(callbacks: SmartRowCallbacks = {}) {
    super(callbacks);
  }

  protected getDeviceConfig(): BluetoothDeviceConfig {
    return {
      filters: [{ namePrefix: "SmartRow" }],
      optionalServices: [SERVICE_UUID],
    };
  }

  protected getServiceConfig(): GattServiceConfig {
    return {
      serviceUuid: SERVICE_UUID,
      characteristics: {
        write: CHAR_UUID_WRITE,
        data: CHAR_UUID_DATA,
      },
    };
  }

  protected async initializeProtocol(): Promise<void> {
    this.smartRowV3 = null;
    this.halted = true;
    this.values = { ...INITIAL_VALUES };
    this.sessionStartMs = null;

    this.startHeartbeat();
    // delayed reset as in PoC
    setTimeout(() => this.sendReset().catch((e) => this.emitError(e)), 3000);
  }

  protected isMatchingDevice(device: any): boolean {
    return device.name && String(device.name).startsWith("SmartRow");
  }

  protected override cleanup(): void {
    this.stopHeartbeat();
    super.cleanup();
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

  /**
   * Send reset sequence to the device and reset internal state
   * This zeros all telemetry values and restarts the session
   */
  async reset(): Promise<void> {
    if (!this.isConnected) {
      throw new Error("Device not connected");
    }

    try {
      // Send reset sequence to device
      await this.sendReset();

      // Reset internal state
      this.values = { ...INITIAL_VALUES };
      this.sessionStartMs = null;
      this.halted = true;

      this.emitEvent("Device reset - all values zeroed");

      // Emit telemetry with reset values
      const telemetry = mapSmartRowToTelemetry(this.values);
      this.emitTelemetry(telemetry);
    } catch (e) {
      this.emitError(e);
      throw e;
    }
  }

  private async sendByte(b: number) {
    await this.writeToCharacteristic("write", new Uint8Array([b]));
  }

  protected onNotify(evt: { target: { value: DataView } }): void {
    try {
      const dv = evt.target.value;
      const u8 = new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength);
      const text = new TextDecoder("ascii").decode(u8);
      if (this.sessionStartMs == null) this.sessionStartMs = Date.now();
      this.emitEvent("RX: " + text);
      this.handleEvent(text).catch((e: unknown) => this.emitError(e));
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
      await this.writeToCharacteristic("write", new Uint8Array(resp));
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
    // Prepare telemetry payload for future WS streaming
    const telemetry = mapSmartRowToTelemetry(this.values);
    this.emitTelemetry(telemetry);
    this.emitEvent("telemetry: " + JSON.stringify(telemetry));

    // Emit force curve if available and complete
    if (this.values.current_force_curve?.isComplete) {
      this.emitForceCurve(this.values.current_force_curve);
      this.emitEvent("force_curve: " + JSON.stringify(this.values.current_force_curve));
    }
  }

  private async safeSend0x23() {
    try {
      await this.sendByte(0x23);
    } catch {}
  }

  /**
   * Start the rowing session
   * SmartRow automatically starts sending data after connection, so this is a no-op
   */
  async start(): Promise<void> {
    // SmartRow starts automatically when connected
    this.emitEvent("SmartRow session started (auto-start after connection)");
  }

  /**
   * Stop the rowing session
   * SmartRow doesn't have a pause/stop command, so we just disconnect
   */
  async stop(): Promise<void> {
    if (this.isConnected) {
      await this.disconnect();
      this.emitEvent("SmartRow session stopped");
    }
  }
}
