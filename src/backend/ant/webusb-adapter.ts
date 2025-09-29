/**
 * WebUSB Adapter
 * Implements WebUSB API for browser environments
 */

import { ANT_USB_FILTERS } from "./constants.js";
import type { IUsbDevice, UsbDeviceInfo } from "./usb-abstraction.js";
import { BaseUsbAdapter } from "./usb-common.js";

/**
 * WebUSB device implementation
 */
export class WebUsbAdapter extends BaseUsbAdapter implements IUsbDevice {
  private device: USBDevice | null = null;
  private interfaceNumber: number | null = null;
  private inEndpoint: number | null = null;
  private outEndpoint: number | null = null;
  private isReading = false;

  constructor(deviceInfo?: UsbDeviceInfo) {
    super(deviceInfo);
  }

  /**
   * Connect to the USB device using WebUSB API
   */
  async connect(): Promise<void> {
    this.log.debug("Starting WebUSB device connection", {
      operation: "connect",
      deviceInfo: this.deviceInfo ? JSON.stringify(this.deviceInfo) : undefined,
    });

    // Check if WebUSB is supported
    if (!("usb" in navigator)) {
      const error = new Error("WebUSB not supported in this browser");
      this.log.error("WebUSB not supported", { operation: "connect" }, error);
      throw error;
    }

    try {
      // Request device selection from user
      this.device = await (navigator as any).usb.requestDevice({
        filters: ANT_USB_FILTERS.map((filter) => ({
          vendorId: parseInt(filter.vendorId.toString()),
          productId: parseInt(filter.productId.toString()),
        })),
      });

      if (!this.device) {
        const error = new Error("No device selected");
        this.log.error("No WebUSB device selected", { operation: "connect" }, error);
        throw error;
      }

      this.log.info("WebUSB device selected", {
        operation: "connect",
        vendorId: `0x${this.device.vendorId.toString(16).padStart(4, "0")}`,
        productId: `0x${this.device.productId.toString(16).padStart(4, "0")}`,
      });

      // Open the device
      await this.device.open();

      // Select configuration (usually configuration 1)
      if (this.device.configuration === null) {
        await this.device.selectConfiguration(1);
      }

      this.log.debug("WebUSB device opened successfully", {
        operation: "connect",
        configuration: this.device.configuration?.configurationValue,
      });

      // Find suitable interface with bulk in/out endpoints
      for (const iface of this.device.configuration!.interfaces) {
        for (const alt of iface.alternates) {
          const hasIn = alt.endpoints.some(
            (e: USBEndpoint) => e.direction === "in" && e.type === "bulk",
          );
          const hasOut = alt.endpoints.some(
            (e: USBEndpoint) => e.direction === "out" && e.type === "bulk",
          );

          if (hasIn && hasOut) {
            this.interfaceNumber = (iface as any).interfaceNumber;

            // Claim the interface
            if (this.interfaceNumber !== null) {
              await this.device.claimInterface(this.interfaceNumber);

              // Select alternate interface if needed
              if (alt.alternateSetting !== (iface.alternate as any).interfaceNumber) {
                await this.device.selectAlternateInterface(
                  this.interfaceNumber,
                  alt.alternateSetting,
                );
              }
            }

            // Find bulk endpoints
            const inEp = alt.endpoints.find(
              (e: USBEndpoint) => e.direction === "in" && e.type === "bulk",
            );
            const outEp = alt.endpoints.find(
              (e: USBEndpoint) => e.direction === "out" && e.type === "bulk",
            );

            if (inEp && outEp) {
              this.inEndpoint = inEp.endpointNumber;
              this.outEndpoint = outEp.endpointNumber;
              break;
            }
          }
        }
        if (this.interfaceNumber !== null) break;
      }

      if (this.interfaceNumber === null || this.inEndpoint === null || this.outEndpoint === null) {
        const error = new Error("No suitable bulk interface found on WebUSB device");
        this.log.error(
          "No suitable bulk interface found",
          {
            operation: "connect",
            interfacesChecked: this.device.configuration!.interfaces.length,
          },
          error,
        );
        throw error;
      }

      this.log.info("WebUSB device connected successfully", {
        operation: "connect",
        interfaceNumber: this.interfaceNumber,
        inEndpoint: this.inEndpoint,
        outEndpoint: this.outEndpoint,
      });

      // Start reading
      this.startReading();
    } catch (error) {
      this.log.error(
        "WebUSB connection failed",
        { operation: "connect" },
        error instanceof Error ? error : new Error(String(error)),
      );
      throw error;
    }
  }

  /**
   * Disconnect from the WebUSB device
   */
  async disconnect(): Promise<void> {
    this.log.debug("Disconnecting from WebUSB device", {
      operation: "disconnect",
      isReading: this.isReading,
      interfaceNumber: this.interfaceNumber,
    });

    this.isReading = false;

    if (this.interfaceNumber !== null && this.device) {
      try {
        await this.device.releaseInterface(this.interfaceNumber);
        this.log.debug("WebUSB interface released successfully", {
          operation: "disconnect",
          interfaceNumber: this.interfaceNumber,
        });
      } catch (error) {
        this.log.warn("Error releasing WebUSB interface", {
          operation: "disconnect",
          interfaceNumber: this.interfaceNumber,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    if (this.device) {
      try {
        await this.device.close();
        this.log.debug("WebUSB device closed successfully", {
          operation: "disconnect",
        });
      } catch (error) {
        this.log.warn("Error closing WebUSB device", {
          operation: "disconnect",
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    this.device = null;
    this.interfaceNumber = null;
    this.inEndpoint = null;
    this.outEndpoint = null;

    this.log.info("WebUSB device disconnected", {
      operation: "disconnect",
    });
  }

  /**
   * Send an ANT message via WebUSB
   */
  async sendMessage(messageId: number, payload: number[] = []): Promise<void> {
    if (!this.device || this.outEndpoint === null) {
      const error = new Error("Device not connected");
      this.log.error(
        "Cannot send ANT+ message - device not connected",
        {
          operation: "sendMessage",
          messageId,
          payloadLength: payload.length,
        },
        error,
      );
      throw error;
    }

    const frame = this.buildAntMessage(messageId, payload);

    this.log.debug("Sending ANT+ message via WebUSB", {
      operation: "sendMessage",
      messageId,
      payloadLength: payload.length,
      frameLength: frame.length,
      outEndpoint: this.outEndpoint,
    });

    try {
      // Convert Uint8Array to ArrayBuffer for WebUSB API compatibility
      const buffer = frame.buffer.slice(
        frame.byteOffset,
        frame.byteOffset + frame.byteLength,
      ) as ArrayBuffer;
      const result = await this.device.transferOut(this.outEndpoint, buffer);

      if (result.status !== "ok") {
        const error = new Error(`WebUSB transfer failed: ${result.status}`);
        this.log.error(
          "ANT+ message send failed",
          {
            operation: "sendMessage",
            messageId,
            payloadLength: payload.length,
            transferStatus: result.status,
          },
          error,
        );
        throw error;
      }

      this.log.debug("ANT+ message sent successfully via WebUSB", {
        operation: "sendMessage",
        messageId,
        payloadLength: payload.length,
        bytesWritten: result.bytesWritten,
      });
    } catch (error) {
      this.log.error(
        "WebUSB transfer error",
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
   * Get device information
   */
  getDeviceInfo(): UsbDeviceInfo | null {
    if (!this.device) return null;

    return {
      vendorId: `0x${this.device.vendorId.toString(16).padStart(4, "0")}`,
      productId: `0x${this.device.productId.toString(16).padStart(4, "0")}`,
    };
  }

  /**
   * Starts reading from the WebUSB endpoint
   */
  private startReading(): void {
    if (!this.device || this.inEndpoint === null || this.isReading) return;

    this.isReading = true;
    this.readNext();
  }

  /**
   * Reads the next USB packet from WebUSB
   */
  private async readNext(): Promise<void> {
    if (!this.device || this.inEndpoint === null || !this.isReading) return;

    try {
      const result = await this.device.transferIn(this.inEndpoint, 64);

      if (result.status === "ok" && result.data) {
        const data = new Uint8Array(result.data.buffer);
        this.log.debug("Received WebUSB data", {
          operation: "readNext",
          dataLength: data.length,
          status: result.status,
        });

        if (data.length > 0) {
          this.appendRxData(data);
        }
      } else if (result.status === "stall") {
        // Clear stall condition
        await this.device.clearHalt("in", this.inEndpoint);
        this.log.debug("WebUSB stall condition cleared", {
          operation: "readNext",
          endpoint: this.inEndpoint,
        });
      }

      // Continue reading
      if (this.isReading) {
        setTimeout(() => this.readNext(), 0);
      }
    } catch (error) {
      this.log.error(
        "WebUSB read error",
        {
          operation: "readNext",
          endpoint: this.inEndpoint,
        },
        error instanceof Error ? error : new Error(String(error)),
      );

      // Continue reading on error to maintain connection
      if (this.isReading) {
        setTimeout(() => this.readNext(), 100);
      }
    }
  }
}
