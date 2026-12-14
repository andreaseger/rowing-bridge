import { mapFtmsToTelemetry } from "./map";
import { parseFtmsRowingData } from "./parser";
import {
  BluetoothRowingClientBase,
  type RowingClientCallbacks,
  type BluetoothDeviceConfig,
  type GattServiceConfig,
  type UnifiedRowingClient,
  type Telemetry,
} from "../common";

const FTMS_SERVICE = 0x1826;
const CHAR_ROWING_DATA = 0x2ad1;
const CHAR_CONTROL_POINT = 0x2ad9;

const CP_OP_REQUEST_CONTROL = 0x00;
const CP_OP_START_OR_RESUME = 0x07;
const CP_OP_STOP_OR_PAUSE = 0x08;
const CP_STOP = 0x01;
const CP_OP_RESPONSE = 0x80;
const CP_RESPONSE_TIMEOUT_MS = 1000;

export type FtmsCallbacks = RowingClientCallbacks;

export class FtmsClient extends BluetoothRowingClientBase implements UnifiedRowingClient {
  private lastTelemetry: Telemetry | null = null;
  private indicationsChar: BluetoothRemoteGATTCharacteristic | null = null;
  private pendingResponse: { op: number; resolve: (result: number | null) => void } | null = null;

  constructor(callbacks: FtmsCallbacks = {}) {
    super(callbacks);
  }
  protected getDeviceConfig(): BluetoothDeviceConfig {
    return {
      filters: [{ services: [FTMS_SERVICE] }],
    };
  }

  protected getServiceConfig(): GattServiceConfig {
    return {
      serviceUuid: FTMS_SERVICE,
      characteristics: {
        data: CHAR_ROWING_DATA,
        control: CHAR_CONTROL_POINT,
      },
    };
  }

  protected async initializeProtocol(): Promise<void> {
    // FTMS doesn't require special initialization
  }

  protected isMatchingDevice(device: any): boolean {
    // FTMS devices can be identified by having the FTMS service
    // Since we can't easily check services without connecting,
    // we'll use a broader match and let the connection attempt validate
    return device.name != null; // Any named device could potentially be FTMS
  }

  protected override cleanup(): void {
    super.cleanup();
    this.indicationsChar = null;
    this.pendingResponse = null;
  }

  protected onNotify(evt: { target: { value: DataView } }): void {
    try {
      const dv = evt.target.value;
      // Log raw bytes in hex for reproducibility in tests
      this.emitEvent("RX: " + this.dataViewToHex(dv));
      const obj = parseFtmsRowingData(dv);

      const telemetry = mapFtmsToTelemetry(obj, Date.now(), this.lastTelemetry ?? undefined);
      this.lastTelemetry = telemetry;
      this.emitTelemetry(telemetry);
      this.emitEvent("telemetry: " + JSON.stringify(telemetry));
    } catch (e) {
      this.emitError(e);
    }
  }

  /**
   * Request control and start the session. The control point is optional, so
   * any failure is logged and never interrupts data streaming.
   */
  async start(): Promise<void> {
    await this.sendControl([CP_OP_REQUEST_CONTROL]);
    await this.sendControl([CP_OP_START_OR_RESUME]);
  }

  async stop(): Promise<void> {
    await this.sendControl([CP_OP_STOP_OR_PAUSE, CP_STOP]);
  }

  private async sendControl(bytes: number[]): Promise<void> {
    const cp = this.characteristics.get("control");
    if (!cp) {
      this.emitEvent("FTMS control point not available, skipping op 0x" + bytes[0]!.toString(16));
      return;
    }
    try {
      const indicating = await this.ensureControlIndications(cp);
      const response = indicating ? this.waitForControlResponse(bytes[0]!) : null;
      await cp.writeValue(new Uint8Array(bytes));
      if (response) {
        const result = await response;
        if (result === null) {
          this.emitEvent(`FTMS control op 0x${bytes[0]!.toString(16)}: no response`);
        } else if (result !== 0x01) {
          this.emitEvent(
            `FTMS control op 0x${bytes[0]!.toString(16)} result 0x${result.toString(16)}`,
          );
        }
      }
    } catch (e) {
      this.pendingResponse = null;
      const msg = e instanceof Error ? e.message : String(e);
      this.emitEvent(`FTMS control op 0x${bytes[0]!.toString(16)} failed: ${msg}`);
    }
  }

  /** Enable indications on the control point (required before writing, FTMS 4.16.3) */
  private async ensureControlIndications(cp: BluetoothRemoteGATTCharacteristic): Promise<boolean> {
    if (this.indicationsChar === cp) return true;
    if (!cp.properties?.indicate) return false;
    try {
      await cp.startNotifications();
      cp.addEventListener("characteristicvaluechanged", (evt: Event) =>
        this.onControlResponse((evt.target as BluetoothRemoteGATTCharacteristic).value),
      );
      this.indicationsChar = cp;
      return true;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      this.emitEvent("FTMS control point indications unavailable: " + msg);
      return false;
    }
  }

  private waitForControlResponse(op: number): Promise<number | null> {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        if (this.pendingResponse?.op === op) this.pendingResponse = null;
        resolve(null);
      }, CP_RESPONSE_TIMEOUT_MS);
      this.pendingResponse = {
        op,
        resolve: (result) => {
          clearTimeout(timer);
          resolve(result);
        },
      };
    });
  }

  private onControlResponse(dv: DataView | undefined): void {
    if (!dv || dv.byteLength < 3 || dv.getUint8(0) !== CP_OP_RESPONSE) return;
    const op = dv.getUint8(1);
    const result = dv.getUint8(2);
    if (this.pendingResponse?.op === op) {
      const pending = this.pendingResponse;
      this.pendingResponse = null;
      pending.resolve(result);
    }
  }

  /**
   * Reset/stop the FTMS device
   * FTMS doesn't have a reset command like SmartRow, so this sends a stop command
   */
  async reset(): Promise<void> {
    if (!this.isConnected) {
      throw new Error("Device not connected");
    }

    try {
      await this.stop();
      this.emitEvent("FTMS device reset (stop command sent)");
    } catch (e) {
      this.emitError(e);
      throw e;
    }
  }
}
