import { mapFtmsToTelemetry } from "./map";
import { parseFtmsRowingData } from "./parser";
const FTMS_SERVICE = 0x1826;
const CHAR_ROWING_DATA = 0x2ad1;
const CHAR_CONTROL_POINT = 0x2ad9;
export type FtmsCallbacks = {
  onUpdate?: (obj: ReturnType<typeof parseFtmsRowingData>) => void;
  onTelemetry?: (payload: unknown) => void;
  onStatus?: (status: string) => void;
  onError?: (err: unknown) => void;
};
export class FtmsClient {
  private device: BluetoothDevice | null = null;
  private server: BluetoothRemoteGATTServer | null = null;
  private rowingChar: BluetoothRemoteGATTCharacteristic | null = null;
  private controlPoint: BluetoothRemoteGATTCharacteristic | null = null;
  private callbacks: FtmsCallbacks;
  constructor(callbacks: FtmsCallbacks = {}) {
    this.callbacks = callbacks;
  }
  async connect(): Promise<void> {
    try {
      this.emitStatus("requesting-device");
      const device = await navigator.bluetooth.requestDevice({
        filters: [{ services: [FTMS_SERVICE] }],
      });
      this.device = device;
      device.addEventListener("gattserverdisconnected", () => this.disconnect());
      this.emitStatus("connecting");
      const server = await device.gatt!.connect();
      this.server = server;
      const service = await server.getPrimaryService(FTMS_SERVICE);
      this.rowingChar = await service.getCharacteristic(CHAR_ROWING_DATA);
      try {
        this.controlPoint = await service.getCharacteristic(CHAR_CONTROL_POINT);
      } catch {
        this.controlPoint = null;
      }
      await this.rowingChar.startNotifications();
      this.rowingChar.addEventListener("characteristicvaluechanged", (e: Event) =>
        this.onNotify(e as any),
      );
      this.emitStatus("connected");
    } catch (e) {
      this.emitError(e);
      await this.disconnect();
      throw e;
    }
  }
  async disconnect(): Promise<void> {
    try {
      if (this.rowingChar) {
        try {
          await this.rowingChar.stopNotifications();
        } catch {}
      }
      if (this.device?.gatt?.connected) {
        this.device.gatt.disconnect();
      }
    } finally {
      this.emitStatus("disconnected");
      this.server = null as any;
      this.rowingChar = null as any;
      this.controlPoint = null as any;
    }
  }
  private onNotify(evt: { target: { value: DataView } }) {
    try {
      const dv = evt.target.value;
      const obj = parseFtmsRowingData(dv);
      this.callbacks.onUpdate?.(obj);
      this.callbacks.onTelemetry?.(mapFtmsToTelemetry(obj));
    } catch (e) {
      this.emitError(e);
    }
  }
  async requestControlAndStart(): Promise<void> {
    if (!this.controlPoint) return;
    await this.controlPoint.writeValue(new Uint8Array([0x00]));
    await this.controlPoint.writeValue(new Uint8Array([0x07]));
  }
  async stopOrPause(): Promise<void> {
    if (!this.controlPoint) return;
    await this.controlPoint.writeValue(new Uint8Array([0x08]));
  }
  private emitStatus(s: string) {
    this.callbacks.onStatus?.(s);
  }
  private emitError(e: unknown) {
    this.callbacks.onError?.(e);
  }
}
