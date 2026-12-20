/**
 * USB Abstraction Layer
 * Provides a common interface for different USB implementations (Node.js USB and WebUSB)
 */

import type { AntMessage } from "./types";

/**
 * USB device information interface
 */
export interface UsbDeviceInfo {
  vendorId: string;
  productId: string;
}

/**
 * USB endpoint interface for data transfer operations
 */
export interface IUsbEndpoint {
  transferIn(length: number): Promise<{ data?: Uint8Array; status: string }>;
  transferOut(data: Uint8Array): Promise<{ status: string }>;
}

/**
 * USB device interface abstraction
 * Common interface for both Node.js USB and WebUSB implementations
 */
export interface IUsbDevice {
  /**
   * Connect to the USB device
   */
  connect(): Promise<void>;

  /**
   * Disconnect from the USB device
   */
  disconnect(): Promise<void>;

  /**
   * Send an ANT message to the device
   */
  sendMessage(messageId: number, payload: number[]): Promise<void>;

  /**
   * Register a message handler for received ANT messages
   */
  onMessage(handler: (message: AntMessage) => void): void;

  /**
   * Remove a message handler
   */
  removeMessageHandler(handler: (message: AntMessage) => void): void;

  /**
   * Get device information
   */
  getDeviceInfo(): UsbDeviceInfo | null;

  /**
   * Optional: register a handler for the device being unplugged/lost
   */
  onDisconnect?(handler: () => void): void;
}

/**
 * USB device factory interface
 * Handles device discovery and instantiation
 */
export interface IUsbDeviceFactory {
  /**
   * Find and return available ANT+ devices
   */
  findDevices(): Promise<UsbDeviceInfo[]>;

  /**
   * Create a USB device instance for the specified device
   */
  createDevice(deviceInfo: UsbDeviceInfo): IUsbDevice;
}

/**
 * USB implementation type
 */
export type UsbImplementation = "node" | "webusb";

/**
 * USB adapter configuration
 */
export interface UsbAdapterConfig {
  implementation: UsbImplementation;
  // Additional implementation-specific options can be added here
}
