import type { Telemetry } from "./telemetry";

/**
 * Status types for Bluetooth connection lifecycle
 */
export type BluetoothStatus =
  | "idle"
  | "requesting-device"
  | "connecting"
  | "connecting-previous"
  | "connected"
  | "reconnecting"
  | "reconnected"
  | "disconnected";

/**
 * Common callback interface for rowing machine clients
 */
export interface RowingClientCallbacks {
  onTelemetry?: (telemetry: Telemetry) => void;
  onEvent?: (text: string) => void;
  onStatus?: (status: BluetoothStatus) => void;
  onError?: (err: unknown) => void;
  onForceCurve?: (forceCurve: any) => void;
}

/**
 * Base interface for rowing machine clients
 */
export interface RowingClient {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  readonly isConnected: boolean;
}

/**
 * Unified rowing client interface with standardized control methods
 */
export interface UnifiedRowingClient extends RowingClient {
  /**
   * Start the rowing session (request control and begin data streaming)
   */
  start(): Promise<void>;

  /**
   * Stop/pause the rowing session
   */
  stop(): Promise<void>;

  /**
   * Reset device and zero all telemetry values
   */
  reset(): Promise<void>;
}

/**
 * Configuration for Bluetooth device discovery
 */
export interface BluetoothDeviceConfig {
  filters: BluetoothLEScanFilter[];
  optionalServices?: BluetoothServiceUUID[];
}

/**
 * Configuration for GATT service connection
 */
export interface GattServiceConfig {
  serviceUuid: BluetoothServiceUUID;
  characteristics: {
    data?: BluetoothCharacteristicUUID;
    write?: BluetoothCharacteristicUUID;
    control?: BluetoothCharacteristicUUID;
  };
}
