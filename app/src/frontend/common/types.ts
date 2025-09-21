import type { Telemetry } from "./telemetry";

/**
 * Status types for Bluetooth connection lifecycle
 */
export type BluetoothStatus =
  | "idle"
  | "requesting-device"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "reconnected"
  | "disconnected";

/**
 * Common callback interface for rowing machine clients
 */
export interface RowingClientCallbacks<TData = any> {
  onUpdate?: (data: TData) => void;
  onTelemetry?: (telemetry: Telemetry) => void;
  onEvent?: (text: string) => void;
  onStatus?: (status: BluetoothStatus) => void;
  onError?: (err: unknown) => void;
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
