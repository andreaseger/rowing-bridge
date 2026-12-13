import type { Telemetry } from "./telemetry";
import type {
  BluetoothStatus,
  RowingClientCallbacks,
  RowingClient,
  BluetoothDeviceConfig,
  GattServiceConfig,
} from "./types";

/**
 * Base class for Bluetooth rowing machine clients that handles common connection patterns
 */
export abstract class BluetoothRowingClientBase implements RowingClient {
  protected device: BluetoothDevice | null = null;
  protected server: BluetoothRemoteGATTServer | null = null;
  protected characteristics: Map<string, BluetoothRemoteGATTCharacteristic> = new Map();
  protected callbacks: RowingClientCallbacks;
  private reconnecting: boolean = false;
  private reconnectAttempt: number = 0;
  private connecting: boolean = false;
  private readonly onGattDisconnected = (): void => this.handleDisconnection();

  constructor(callbacks: RowingClientCallbacks = {}) {
    this.callbacks = callbacks;
  }

  get isConnected(): boolean {
    return this.device?.gatt?.connected ?? false;
  }

  /**
   * Connect to the Bluetooth device using the provided configuration
   */
  async connect(): Promise<void> {
    // Prevent multiple simultaneous connection attempts
    if (this.connecting) {
      throw new Error("Connection already in progress");
    }

    if (this.isConnected) {
      this.emitEvent("Already connected to device");
      return;
    }

    this.connecting = true;

    try {
      // First, try to find a previously paired device
      const previousDevice = await this.findPreviousDevice();

      if (previousDevice) {
        this.emitStatus("connecting-previous");
        this.attachDevice(previousDevice);
        await this.performConnection();
        return;
      }

      // If no previous device found, request a new one
      this.emitStatus("requesting-device");

      const deviceConfig = this.getDeviceConfig();
      const device = await navigator.bluetooth.requestDevice(deviceConfig);

      if (!device || !(device as any).gatt) {
        throw new Error("No Bluetooth device selected or GATT not available");
      }

      this.attachDevice(device);

      await this.performConnection();
    } catch (e) {
      this.emitError(e);
      await this.disconnect();
      throw e;
    } finally {
      this.connecting = false;
    }
  }

  /**
   * Perform the actual GATT connection with retry logic
   */
  protected async performConnection(maxAttempts: number = 3): Promise<void> {
    let lastError: unknown = null;

    if (!this.device || !(this.device as any).gatt) {
      throw new Error("Cannot connect: no device/GATT. Please select a device first.");
    }

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        this.emitStatus("connecting");
        this.server = await this.device!.gatt!.connect();

        const serviceConfig = this.getServiceConfig();
        const service = await this.server.getPrimaryService(serviceConfig.serviceUuid);

        // Setup characteristics
        await this.setupCharacteristics(service, serviceConfig);

        // Setup notifications
        await this.setupNotifications();

        // Perform protocol-specific initialization
        await this.initializeProtocol();

        this.emitStatus("connected");
        lastError = null;
        break;
      } catch (e) {
        lastError = e;
        const errorMessage = e instanceof Error ? e.message : String(e);
        this.emitError(e);

        // Provide more specific error feedback
        if (attempt < maxAttempts) {
          this.emitEvent(`Connection attempt ${attempt} failed: ${errorMessage}. Retrying...`);
          // Exponential backoff with longer delays for better reliability
          await new Promise((r) => setTimeout(r, 500 * attempt));
        } else {
          this.emitEvent(
            `All ${maxAttempts} connection attempts failed. Last error: ${errorMessage}`,
          );
        }
      }
    }

    if (lastError) {
      throw lastError;
    }
  }

  /**
   * Setup GATT characteristics based on service config
   */
  protected async setupCharacteristics(
    service: BluetoothRemoteGATTService,
    config: GattServiceConfig,
  ): Promise<void> {
    for (const [name, uuid] of Object.entries(config.characteristics)) {
      if (uuid) {
        try {
          const char = await service.getCharacteristic(uuid);
          this.characteristics.set(name, char);
        } catch (e) {
          // Some characteristics may be optional
          if (name !== "control") {
            // control is often optional
            throw e;
          }
        }
      }
    }
  }

  /**
   * Setup notifications for data characteristics
   */
  protected async setupNotifications(): Promise<void> {
    const dataChar = this.characteristics.get("data");
    if (dataChar) {
      await dataChar.startNotifications();
      dataChar.addEventListener("characteristicvaluechanged", (evt: Event) =>
        this.onNotify(evt as any),
      );
    }
  }

  /**
   * Disconnect from the device
   */
  async disconnect(): Promise<void> {
    try {
      // Stop notifications
      for (const char of this.characteristics.values()) {
        try {
          await char.stopNotifications();
        } catch {}
      }

      // Disconnect GATT
      if (this.device?.gatt?.connected) {
        this.device.gatt.disconnect();
      }
    } finally {
      this.cleanup();
    }
  }

  /**
   * Set the active device; the disconnect listener is registered exactly once per device
   */
  private attachDevice(device: BluetoothDevice): void {
    this.device?.removeEventListener("gattserverdisconnected", this.onGattDisconnected);
    this.device = device;
    // removing first keeps this idempotent when the same device object is reused
    device.removeEventListener("gattserverdisconnected", this.onGattDisconnected);
    device.addEventListener("gattserverdisconnected", this.onGattDisconnected);
  }

  /**
   * Clean up internal state
   */
  protected cleanup(): void {
    this.emitStatus("disconnected");
    this.device?.removeEventListener("gattserverdisconnected", this.onGattDisconnected);
    this.device = null;
    this.server = null;
    this.characteristics.clear();
    this.connecting = false;
  }

  /**
   * Handle disconnection events
   */
  protected handleDisconnection(): void {
    this.cleanup();
  }

  /**
   * Handle incoming notifications from the device
   */
  protected abstract onNotify(evt: { target: { value: DataView } }): void;

  /**
   * Get device configuration for bluetooth.requestDevice()
   */
  protected abstract getDeviceConfig(): BluetoothDeviceConfig;

  /**
   * Get service configuration for GATT setup
   */
  protected abstract getServiceConfig(): GattServiceConfig;

  /**
   * Initialize protocol-specific behavior after connection
   */
  protected abstract initializeProtocol(): Promise<void>;

  /**
   * Utility: Convert DataView to hex string for logging
   */
  protected dataViewToHex(dv: DataView): string {
    const u8 = new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength);
    let out = "";
    for (const b of u8) {
      out += b.toString(16).toUpperCase().padStart(2, "0");
    }
    return out;
  }

  /**
   * Utility: Write to a characteristic
   */
  protected async writeToCharacteristic(name: string, data: BufferSource): Promise<void> {
    const char = this.characteristics.get(name);
    if (!char) {
      throw new Error(`Characteristic '${name}' not available`);
    }
    await char.writeValue(data);
  }

  // Event emission helpers
  protected emitEvent(text: string): void {
    this.callbacks.onEvent?.(text);
  }

  protected emitStatus(status: BluetoothStatus): void {
    this.callbacks.onStatus?.(status);
  }

  protected emitError(err: unknown): void {
    this.callbacks.onError?.(err);
  }

  protected emitTelemetry(telemetry: Telemetry): void {
    this.callbacks.onTelemetry?.(telemetry);
  }

  protected emitForceCurve(forceCurve: any): void {
    this.callbacks.onForceCurve?.(forceCurve);
  }

  /**
   * Enable automatic reconnection when connection is lost
   */
  async enableReconnect(): Promise<void> {
    this.reconnecting = true;
    this.reconnectAttempt = 0;
    await this.tryReconnectLoop();
  }

  /**
   * Disable automatic reconnection
   */
  disableReconnect(): void {
    this.reconnecting = false;
  }

  /**
   * Check if reconnection is currently enabled
   */
  get isReconnecting(): boolean {
    return this.reconnecting;
  }

  /**
   * Get a previously paired device that matches this client's criteria
   * Subclasses should override this to implement device-specific filtering
   */
  protected async findPreviousDevice(): Promise<BluetoothDevice | null> {
    try {
      const devices = await (navigator as any).bluetooth.getDevices?.();
      if (!Array.isArray(devices)) return null;

      return devices.find((device: any) => this.isMatchingDevice(device)) || null;
    } catch {
      return null;
    }
  }

  /**
   * Check if a device matches this client's criteria
   * Subclasses should override this to implement device-specific matching
   */
  protected abstract isMatchingDevice(device: any): boolean;

  /**
   * Main reconnection loop with exponential backoff
   */
  private async tryReconnectLoop(): Promise<void> {
    while (this.reconnecting) {
      try {
        const device = await this.findPreviousDevice();
        if (device) {
          this.device = device;
          this.emitStatus("reconnecting");
          await this.performConnection(1); // single attempt for reconnect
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
