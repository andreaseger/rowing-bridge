/**
 * ANT+ USB Communication Module
 * Handles low-level USB communication with ANT+ dongles using pluggable USB implementations
 */

import { logger } from "./logger";
import type { AntMessage } from "./types";
import type { IUsbDevice } from "./usb-abstraction";

/**
 * ANT+ USB Device wrapper with pluggable USB implementations
 */
export class AntUsbDevice {
  private usbDevice: IUsbDevice;
  private messageHandlers: ((message: AntMessage) => void)[] = [];
  private log = logger.createComponentLogger("AntUsbDevice");

  constructor(usbDevice: IUsbDevice) {
    this.usbDevice = usbDevice;
  }

  /**
   * Finds and connects to an ANT+ USB dongle
   */
  async connect(): Promise<void> {
    this.log.debug("Starting ANT+ USB device connection", {
      operation: "connect",
    });

    try {
      await this.usbDevice.connect();
      this.log.info("ANT+ USB device connected successfully", {
        operation: "connect",
      });
    } catch (error) {
      this.log.error(
        "ANT+ USB device connection failed",
        {
          operation: "connect",
        },
        error instanceof Error ? error : new Error(String(error)),
      );
      throw error;
    }
  }

  /**
   * Disconnects from the USB device
   */
  async disconnect(): Promise<void> {
    this.log.debug("Disconnecting from ANT+ USB device", {
      operation: "disconnect",
    });

    try {
      await this.usbDevice.disconnect();
      this.log.info("ANT+ USB device disconnected", {
        operation: "disconnect",
      });
    } catch (error) {
      this.log.error(
        "ANT+ USB device disconnection failed",
        {
          operation: "disconnect",
        },
        error instanceof Error ? error : new Error(String(error)),
      );
      throw error;
    }
  }

  /**
   * Sends an ANT message
   */
  async sendMessage(messageId: number, payload: number[] = []): Promise<void> {
    this.log.debug("Sending ANT+ message", {
      operation: "sendMessage",
      messageId,
      payloadLength: payload.length,
    });

    try {
      await this.usbDevice.sendMessage(messageId, payload);
      this.log.debug("ANT+ message sent successfully", {
        operation: "sendMessage",
        messageId,
        payloadLength: payload.length,
      });
    } catch (error) {
      this.log.error(
        "ANT+ message send failed",
        {
          operation: "sendMessage",
          messageId,
          payloadLength: payload.length,
        },
        error instanceof Error ? error : new Error(String(error)),
      );
      throw error;
    }
  }

  /**
   * Adds a message handler
   */
  onMessage(handler: (message: AntMessage) => void): void {
    this.messageHandlers.push(handler);
    this.usbDevice.onMessage(handler);
  }

  /**
   * Removes a message handler
   */
  removeMessageHandler(handler: (message: AntMessage) => void): void {
    const index = this.messageHandlers.indexOf(handler);
    if (index >= 0) {
      this.messageHandlers.splice(index, 1);
      this.usbDevice.removeMessageHandler(handler);
    }
  }

  /**
   * Registers a handler for the dongle being unplugged (if the adapter supports it)
   */
  onDisconnect(handler: () => void): void {
    this.usbDevice.onDisconnect?.(handler);
  }

  /**
   * Gets device information
   */
  getDeviceInfo(): { vendorId: string; productId: string } | null {
    return this.usbDevice.getDeviceInfo();
  }
}
