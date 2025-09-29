/**
 * Common USB functionality shared between Node.js and WebUSB adapters
 */

import { ANT } from "./constants.js";
import { logger } from "./logger.js";
import type { AntMessage } from "./types.js";

/**
 * Shared USB message processing utilities
 */
export class UsbMessageProcessor {
  private rxBuffer = new Uint8Array(0);
  private messageHandlers: ((message: AntMessage) => void)[] = [];
  private log = logger.createComponentLogger("UsbMessageProcessor");

  /**
   * Builds an ANT message frame with checksum
   */
  buildAntMessage(messageId: number, payload: number[]): Uint8Array {
    const length = payload.length & 0xff;
    const frameWithoutChecksum = [ANT.SYNC, length, messageId, ...payload];

    let checksum = 0x00;
    for (const byte of frameWithoutChecksum) {
      checksum ^= byte;
    }

    return new Uint8Array([...frameWithoutChecksum, checksum]);
  }

  /**
   * Validates ANT message checksum
   */
  validateChecksum(frame: Uint8Array): boolean {
    let checksum = 0x00;
    for (let i = 0; i < frame.length - 1; i++) {
      checksum ^= frame[i]!;
    }
    return checksum === frame[frame.length - 1]!;
  }

  /**
   * Parses an ANT message from a validated frame
   */
  parseAntMessage(frame: Uint8Array): AntMessage {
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
   * Appends received data and processes complete messages
   */
  appendRxData(data: Uint8Array): void {
    // Combine with existing buffer
    const combined = new Uint8Array(this.rxBuffer.length + data.length);
    combined.set(this.rxBuffer, 0);
    combined.set(data, this.rxBuffer.length);
    this.rxBuffer = combined;

    this.log.debug("Processing received USB data", {
      operation: "appendRxData",
      bufferSize: this.rxBuffer.length,
      newDataLength: data.length,
    });

    // Process complete messages
    let offset = 0;
    let messagesProcessed = 0;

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
        messagesProcessed++;
      }

      offset += totalLength;
    }

    // Keep remaining bytes for next iteration
    this.rxBuffer = this.rxBuffer.slice(offset);

    if (messagesProcessed > 0) {
      this.log.debug("Processed ANT+ messages", {
        operation: "appendRxData",
        messagesProcessed,
        remainingBufferSize: this.rxBuffer.length,
      });
    }
  }

  /**
   * Register a message handler
   */
  onMessage(handler: (message: AntMessage) => void): void {
    this.messageHandlers.push(handler);
  }

  /**
   * Remove a message handler
   */
  removeMessageHandler(handler: (message: AntMessage) => void): void {
    const index = this.messageHandlers.indexOf(handler);
    if (index >= 0) {
      this.messageHandlers.splice(index, 1);
    }
  }

  /**
   * Notifies all message handlers
   */
  protected notifyMessageHandlers(message: AntMessage): void {
    this.log.debug("Notifying ANT+ message handlers", {
      operation: "notifyMessageHandlers",
      messageId: message.messageId,
      payloadLength: message.payload.length,
      handlerCount: this.messageHandlers.length,
    });

    for (const handler of this.messageHandlers) {
      try {
        handler(message);
      } catch (error) {
        this.log.error(
          "Error in ANT message handler",
          {
            operation: "notifyMessageHandlers",
            messageId: message.messageId,
            handlerIndex: this.messageHandlers.indexOf(handler),
          },
          error instanceof Error ? error : new Error(String(error)),
        );
      }
    }
  }
}

/**
 * USB adapter state management
 */
export interface IUsbAdapterState {
  device: any; // USB device (Node.js usb.Device or WebUSB USBDevice)
  interface: any; // Interface (Node.js usb.Interface or null for WebUSB)
  inEndpoint: any; // Input endpoint
  outEndpoint: any; // Output endpoint
  isReading: boolean;
}

/**
 * Abstract base class for USB adapters
 */
export abstract class BaseUsbAdapter {
  protected messageProcessor = new UsbMessageProcessor();
  protected log = logger.createComponentLogger(this.constructor.name);

  constructor(protected deviceInfo?: { vendorId: string; productId: string }) {}

  // Abstract methods that must be implemented by concrete adapters
  abstract connect(): Promise<void>;
  abstract disconnect(): Promise<void>;
  abstract sendMessage(messageId: number, payload: number[]): Promise<void>;
  abstract getDeviceInfo(): { vendorId: string; productId: string } | null;

  // Common interface implementation
  onMessage(handler: (message: AntMessage) => void): void {
    this.messageProcessor.onMessage(handler);
  }

  removeMessageHandler(handler: (message: AntMessage) => void): void {
    this.messageProcessor.removeMessageHandler(handler);
  }

  // Protected helper methods for subclasses
  protected buildAntMessage(messageId: number, payload: number[]): Uint8Array {
    return this.messageProcessor.buildAntMessage(messageId, payload);
  }

  protected appendRxData(data: Uint8Array): void {
    this.messageProcessor.appendRxData(data);
  }

  protected validateChecksum(frame: Uint8Array): boolean {
    return this.messageProcessor.validateChecksum(frame);
  }

  protected parseAntMessage(frame: Uint8Array): AntMessage {
    return this.messageProcessor.parseAntMessage(frame);
  }
}
