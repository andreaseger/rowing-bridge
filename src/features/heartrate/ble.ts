/**
 * BLE Heart Rate Client
 * Connects to standard BLE Heart Rate Service (0x180D)
 */

import { parseHeartRateMeasurement } from "./parser";

const HR_SERVICE_UUID = 0x180d;
const HR_MEASUREMENT_UUID = 0x2a37;

export interface HeartRateCallbacks {
  onHeartRate?: (bpm: number) => void;
  onStatus?: (status: "idle" | "connecting" | "connected" | "disconnected") => void;
  onError?: (err: unknown) => void;
}

/**
 * Heart Rate BLE Client
 * Simple client for connecting to standard BLE heart rate sensors
 */
export class HeartRateClient {
  private device: BluetoothDevice | null = null;
  private server: BluetoothRemoteGATTServer | null = null;
  private characteristic: BluetoothRemoteGATTCharacteristic | null = null;
  private callbacks: HeartRateCallbacks;
  private connecting: boolean = false;

  constructor(callbacks: HeartRateCallbacks = {}) {
    this.callbacks = callbacks;
  }

  get isConnected(): boolean {
    return this.device?.gatt?.connected ?? false;
  }

  /**
   * Connect to a heart rate sensor
   */
  async connect(): Promise<void> {
    if (this.connecting) {
      throw new Error("Connection already in progress");
    }

    if (this.isConnected) {
      this.emitStatus("connected");
      return;
    }

    this.connecting = true;

    try {
      this.emitStatus("connecting");

      // Request heart rate device
      this.device = await navigator.bluetooth.requestDevice({
        filters: [{ services: [HR_SERVICE_UUID] }],
        optionalServices: [HR_SERVICE_UUID],
      });

      if (!this.device?.gatt) {
        throw new Error("No Bluetooth device selected or GATT not available");
      }

      // Listen for disconnection
      this.device.addEventListener("gattserverdisconnected", () => this.handleDisconnection());

      // Connect to GATT server
      this.server = await this.device.gatt.connect();

      // Get Heart Rate Service
      const service = await this.server.getPrimaryService(HR_SERVICE_UUID);

      // Get Heart Rate Measurement characteristic
      this.characteristic = await service.getCharacteristic(HR_MEASUREMENT_UUID);

      // Start notifications
      await this.characteristic.startNotifications();
      this.characteristic.addEventListener("characteristicvaluechanged", (event) => {
        this.onNotify(event as any);
      });

      this.emitStatus("connected");
    } catch (e) {
      this.emitError(e);
      await this.disconnect();
      throw e;
    } finally {
      this.connecting = false;
    }
  }

  /**
   * Disconnect from the heart rate sensor
   */
  async disconnect(): Promise<void> {
    try {
      if (this.characteristic) {
        try {
          await this.characteristic.stopNotifications();
        } catch {
          // Ignore errors during cleanup
        }
        this.characteristic = null;
      }

      if (this.server?.connected) {
        this.server.disconnect();
      }

      this.server = null;
      this.device = null;

      this.emitStatus("disconnected");
    } catch (e) {
      this.emitError(e);
    }
  }

  /**
   * Handle GATT server disconnection
   */
  private handleDisconnection(): void {
    this.characteristic = null;
    this.server = null;
    this.emitStatus("disconnected");
  }

  /**
   * Handle heart rate measurement notification
   */
  private onNotify(event: { target: { value: DataView } }): void {
    try {
      const dv = event.target.value;
      const measurement = parseHeartRateMeasurement(dv);

      if (this.callbacks.onHeartRate) {
        this.callbacks.onHeartRate(measurement.heartRateBpm);
      }
    } catch (e) {
      this.emitError(e);
    }
  }

  private emitStatus(status: "idle" | "connecting" | "connected" | "disconnected"): void {
    if (this.callbacks.onStatus) {
      this.callbacks.onStatus(status);
    }
  }

  private emitError(err: unknown): void {
    if (this.callbacks.onError) {
      this.callbacks.onError(err);
    }
  }
}
