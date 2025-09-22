/**
 * ANT+ USB Communication Module
 * Handles low-level USB communication with ANT+ dongles
 */

import * as usb from "usb";

import { ANT, ANT_USB_FILTERS } from "./constants.js";
import type { AntMessage } from "./types.js";

/**
 * ANT+ USB Device wrapper
 */
export class AntUsbDevice {
  private device: usb.Device | null = null;
  private interface: usb.Interface | null = null;
  private inEndpoint: usb.InEndpoint | null = null;
  private outEndpoint: usb.OutEndpoint | null = null;
  private isReading = false;
  private rxBuffer = new Uint8Array(0);
  private messageHandlers: ((message: AntMessage) => void)[] = [];

  /**
   * Finds and connects to an ANT+ USB dongle
   */
  async connect(): Promise<void> {
    // Find ANT+ device
    const devices = usb.getDeviceList();
    this.device = null;

    for (const device of devices) {
      const desc = device.deviceDescriptor;
      const isAntDevice = ANT_USB_FILTERS.some(
        (filter) => filter.vendorId === desc.idVendor && filter.productId === desc.idProduct,
      );

      if (isAntDevice) {
        this.device = device;
        break;
      }
    }

    if (!this.device) {
      throw new Error("No ANT+ USB dongle found. Please connect an ANT+ device.");
    }

    // Open device
    this.device.open();

    // Find suitable interface with bulk in/out endpoints
    const config = this.device.configDescriptor;
    if (!config) {
      throw new Error("Device configuration not available");
    }

    let targetInterface: usb.Interface | null = null;
    let inEp: usb.InEndpoint | null = null;
    let outEp: usb.OutEndpoint | null = null;

    for (const iface of config.interfaces) {
      for (const altSetting of iface) {
        const endpoints = altSetting.endpoints;

        // Find bulk IN endpoint (bit 7 = 1 for IN direction)
        const inEndpointDesc = endpoints.find(
          (ep) =>
            (ep.bEndpointAddress & 0x80) !== 0 && // IN direction
            (ep.bmAttributes & 0x03) === 2, // Bulk transfer type
        );

        // Find bulk OUT endpoint (bit 7 = 0 for OUT direction)
        const outEndpointDesc = endpoints.find(
          (ep) =>
            (ep.bEndpointAddress & 0x80) === 0 && // OUT direction
            (ep.bmAttributes & 0x03) === 2, // Bulk transfer type
        );

        if (inEndpointDesc && outEndpointDesc) {
          // Claim the interface and get the actual endpoint objects
          targetInterface = this.device!.interface(altSetting.bInterfaceNumber);

          // Get the endpoint objects from the interface
          inEp = targetInterface.endpoint(inEndpointDesc.bEndpointAddress) as usb.InEndpoint;
          outEp = targetInterface.endpoint(outEndpointDesc.bEndpointAddress) as usb.OutEndpoint;
          break;
        }
      }
      if (targetInterface) break;
    }

    if (!targetInterface || !inEp || !outEp) {
      throw new Error("No suitable bulk interface found on ANT+ device");
    }

    // Claim interface
    this.interface = targetInterface;
    this.interface.claim();

    this.inEndpoint = inEp;
    this.outEndpoint = outEp;

    // Start reading
    this.startReading();
  }

  /**
   * Disconnects from the USB device
   */
  async disconnect(): Promise<void> {
    this.isReading = false;

    if (this.interface) {
      try {
        this.interface.release(() => {
          // Release callback
        });
      } catch (error) {
        console.warn("Error releasing USB interface:", error);
      }
    }

    if (this.device) {
      try {
        this.device.close();
      } catch (error) {
        console.warn("Error closing USB device:", error);
      }
    }

    this.device = null;
    this.interface = null;
    this.inEndpoint = null;
    this.outEndpoint = null;
    this.rxBuffer = new Uint8Array(0);
  }

  /**
   * Sends an ANT message
   */
  async sendMessage(messageId: number, payload: number[] = []): Promise<void> {
    if (!this.outEndpoint) {
      throw new Error("Device not connected");
    }

    const frame = this.buildAntMessage(messageId, payload);

    return new Promise((resolve, reject) => {
      this.outEndpoint!.transfer(Buffer.from(frame), (error) => {
        if (error) {
          reject(new Error(`USB transfer failed: ${error.message}`));
        } else {
          resolve();
        }
      });
    });
  }

  /**
   * Adds a message handler
   */
  onMessage(handler: (message: AntMessage) => void): void {
    this.messageHandlers.push(handler);
  }

  /**
   * Removes a message handler
   */
  removeMessageHandler(handler: (message: AntMessage) => void): void {
    const index = this.messageHandlers.indexOf(handler);
    if (index >= 0) {
      this.messageHandlers.splice(index, 1);
    }
  }

  /**
   * Gets device information
   */
  getDeviceInfo(): { vendorId: string; productId: string } | null {
    if (!this.device) return null;

    const desc = this.device.deviceDescriptor;
    return {
      vendorId: `0x${desc.idVendor.toString(16).padStart(4, "0")}`,
      productId: `0x${desc.idProduct.toString(16).padStart(4, "0")}`,
    };
  }

  /**
   * Builds an ANT message frame with checksum
   */
  private buildAntMessage(messageId: number, payload: number[]): Uint8Array {
    const length = payload.length & 0xff;
    const frameWithoutChecksum = [ANT.SYNC, length, messageId, ...payload];

    let checksum = 0x00;
    for (const byte of frameWithoutChecksum) {
      checksum ^= byte;
    }

    return new Uint8Array([...frameWithoutChecksum, checksum]);
  }

  /**
   * Starts reading from the USB endpoint
   */
  private startReading(): void {
    if (!this.inEndpoint || this.isReading) return;

    this.isReading = true;
    this.readNext();
  }

  /**
   * Reads the next USB packet
   */
  private readNext(): void {
    if (!this.inEndpoint || !this.isReading) return;

    this.inEndpoint.transfer(64, (error, data) => {
      if (error) {
        console.error("USB read error:", error);
        return;
      }

      if (data && data.length > 0) {
        this.appendRxData(new Uint8Array(data));
      }

      // Continue reading
      if (this.isReading) {
        setImmediate(() => this.readNext());
      }
    });
  }

  /**
   * Appends received data and processes complete messages
   */
  private appendRxData(data: Uint8Array): void {
    // Combine with existing buffer
    const combined = new Uint8Array(this.rxBuffer.length + data.length);
    combined.set(this.rxBuffer, 0);
    combined.set(data, this.rxBuffer.length);
    this.rxBuffer = combined;

    // Process complete messages
    let offset = 0;
    while (this.rxBuffer.length - offset >= 4) {
      // Look for sync byte
      if (this.rxBuffer[offset] !== ANT.SYNC) {
        offset += 1;
        continue;
      }

      const length = this.rxBuffer[offset + 1]!;
      const totalLength = 4 + length; // sync + length + messageId + payload + checksum

      // Check if we have the complete message
      if (this.rxBuffer.length - offset < totalLength) {
        break;
      }

      // Extract and validate message
      const frame = this.rxBuffer.slice(offset, offset + totalLength);
      if (this.validateChecksum(frame)) {
        const message = this.parseAntMessage(frame);
        this.notifyMessageHandlers(message);
      }

      offset += totalLength;
    }

    // Keep remaining bytes for next iteration
    this.rxBuffer = this.rxBuffer.slice(offset);
  }

  /**
   * Validates ANT message checksum
   */
  private validateChecksum(frame: Uint8Array): boolean {
    let checksum = 0x00;
    for (let i = 0; i < frame.length - 1; i++) {
      checksum ^= frame[i]!;
    }
    return checksum === frame[frame.length - 1]!;
  }

  /**
   * Parses an ANT message from a validated frame
   */
  private parseAntMessage(frame: Uint8Array): AntMessage {
    if (frame.length < 4) {
      throw new Error("Invalid ANT frame: too short");
    }

    const length = frame[1]!;
    const messageId = frame[2]!;
    const payload = frame.slice(3, 3 + length);
    const checksum = frame[frame.length - 1]!;

    return {
      sync: frame[0]!,
      length,
      messageId,
      payload,
      checksum,
    };
  }

  /**
   * Notifies all message handlers
   */
  private notifyMessageHandlers(message: AntMessage): void {
    for (const handler of this.messageHandlers) {
      try {
        handler(message);
      } catch (error) {
        console.error("Error in ANT message handler:", error);
      }
    }
  }
}
