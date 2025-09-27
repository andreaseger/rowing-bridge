import { mapFtmsToTelemetry } from "./map";
import { parseFtmsRowingData, type FtmsRowingData } from "./parser";
import {
  BluetoothRowingClientBase,
  type RowingClientCallbacks,
  type BluetoothDeviceConfig,
  type GattServiceConfig,
  type UnifiedRowingClient,
} from "../common";

const FTMS_SERVICE = 0x1826;
const CHAR_ROWING_DATA = 0x2ad1;
const CHAR_CONTROL_POINT = 0x2ad9;

export type FtmsCallbacks = RowingClientCallbacks<FtmsRowingData>;

export class FtmsClient
  extends BluetoothRowingClientBase<FtmsRowingData>
  implements UnifiedRowingClient
{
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

  protected onNotify(evt: { target: { value: DataView } }): void {
    try {
      const dv = evt.target.value;
      // Log raw bytes in hex for reproducibility in tests
      this.emitEvent("RX: " + this.dataViewToHex(dv));
      const obj = parseFtmsRowingData(dv);
      this.emitUpdate(obj);

      const telemetry = mapFtmsToTelemetry(obj);
      this.emitTelemetry(telemetry);
      this.emitEvent("telemetry: " + JSON.stringify(telemetry));
    } catch (e) {
      this.emitError(e);
    }
  }

  async start(): Promise<void> {
    await this.writeToCharacteristic("control", new Uint8Array([0x00]));
    await this.writeToCharacteristic("control", new Uint8Array([0x07]));
  }

  async stop(): Promise<void> {
    await this.writeToCharacteristic("control", new Uint8Array([0x08]));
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
