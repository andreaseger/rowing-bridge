/**
 * WebUSB Adapter
 * Implements WebUSB API for browser environments
 */

import { ANT_USB_FILTERS } from "./constants";
import type { IUsbDevice, UsbDeviceInfo } from "./usb-abstraction";
import { BaseUsbAdapter } from "./usb-common";

const ANT_WEBUSB_FILTERS: USBDeviceFilter[] = ANT_USB_FILTERS.map((filter) => ({
  vendorId: filter.vendorId,
  productId: filter.productId,
}));

function getWebUsb(): USB | null {
  return typeof navigator !== "undefined" && "usb" in navigator
    ? ((navigator as any).usb as USB)
    : null;
}

function isAntDongle(device: USBDevice): boolean {
  return ANT_WEBUSB_FILTERS.some(
    (f) => f.vendorId === device.vendorId && f.productId === device.productId,
  );
}

/**
 * Returns an ANT+ dongle this origin already has WebUSB permission for
 * (navigator.usb.getDevices()), or null. Needs no user gesture, so the UI can
 * call it on page load to know whether the dongle is already paired.
 */
export async function findPermittedAntDevice(): Promise<USBDevice | null> {
  const usb = getWebUsb();
  if (!usb || typeof usb.getDevices !== "function") return null;
  try {
    const devices = await usb.getDevices();
    return devices.find(isAntDongle) ?? null;
  } catch {
    return null;
  }
}

/**
 * WebUSB device implementation
 */
export class WebUsbAdapter extends BaseUsbAdapter implements IUsbDevice {
  private device: USBDevice | null = null;
  private interfaceNumber: number | null = null;
  private inEndpoint: number | null = null;
  private outEndpoint: number | null = null;
  private isReading = false;
  private disconnectHandlers: (() => void)[] = [];
  private readonly onUsbDisconnect = (event: Event): void => {
    const device = (event as USBConnectionEvent).device;
    if (device && device === this.device) {
      this.handleDeviceLost("WebUSB device unplugged");
    }
  };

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
      // Reuse an already-permitted dongle (no chooser / user gesture needed),
      // fall back to asking the user to select one
      this.device = await findPermittedAntDevice();
      if (this.device) {
        this.log.debug("Reusing permitted WebUSB device", { operation: "connect" });
      } else {
        this.log.debug("Requesting WebUSB device selection", {
          operation: "connect",
          filters: ANT_WEBUSB_FILTERS,
        });
        this.device = await (navigator as any).usb.requestDevice({
          filters: ANT_WEBUSB_FILTERS,
        });
      }

      if (!this.device) {
        const error = new Error("No device selected");
        this.log.error("No WebUSB device selected", { operation: "connect" }, error);
        throw error;
      }

      this.log.info("WebUSB device selected", {
        operation: "connect",
        vendorId: `0x${this.device.vendorId.toString(16).padStart(4, "0")}`,
        productId: `0x${this.device.productId.toString(16).padStart(4, "0")}`,
        deviceClass: this.device.deviceClass,
        deviceSubclass: this.device.deviceSubclass,
        deviceProtocol: this.device.deviceProtocol,
      });

      // Open the device
      await this.device.open();

      this.log.debug("WebUSB device opened", {
        operation: "connect",
        opened: this.device!.opened,
        configurations: this.device!.configurations?.length || 0,
      });

      // Select configuration (usually configuration 1)
      if (this.device.configuration === null) {
        await this.device.selectConfiguration(1);
        this.log.debug("Selected configuration 1", {
          operation: "connect",
          configurationValue: this.device!.configuration
            ? (this.device!.configuration as any).configurationValue
            : null,
        });
      }

      this.log.debug("WebUSB device opened successfully", {
        operation: "connect",
        configuration: this.device!.configuration
          ? (this.device!.configuration as any).configurationValue
          : null,
      });

      // Find suitable interface with bulk in/out endpoints
      const configuration = this.device!.configuration!;
      this.log.debug("Scanning WebUSB interfaces", {
        operation: "connect",
        interfaceCount: configuration.interfaces.length,
      });

      for (const iface of configuration.interfaces) {
        this.log.debug("Checking interface", {
          operation: "connect",
          interfaceNumber: (iface as any).interfaceNumber,
          alternateCount: iface.alternates.length,
        });

        for (const alt of iface.alternates) {
          this.log.debug("Checking alternate setting", {
            operation: "connect",
            alternateSetting: alt.alternateSetting,
            endpointCount: alt.endpoints.length,
          });

          const hasIn = alt.endpoints.some(
            (e: USBEndpoint) => e.direction === "in" && e.type === "bulk",
          );
          const hasOut = alt.endpoints.some(
            (e: USBEndpoint) => e.direction === "out" && e.type === "bulk",
          );

          this.log.debug("Interface capabilities", {
            operation: "connect",
            hasIn,
            hasOut,
            endpoints: alt.endpoints.map((e: any) => ({
              type: e.type,
              direction: e.direction,
              endpointNumber: e.endpointNumber,
            })),
          });

          if (hasIn && hasOut) {
            this.interfaceNumber = (iface as any).interfaceNumber;

            // Claim the interface
            if (this.interfaceNumber !== null) {
              await this.device.claimInterface(this.interfaceNumber);

              // Select alternate interface if it's not the default (0)
              if (alt.alternateSetting !== 0) {
                await this.device.selectAlternateInterface(
                  this.interfaceNumber,
                  alt.alternateSetting,
                );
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

                this.log.debug("WebUSB interface and endpoints configured", {
                  operation: "connect",
                  interfaceNumber: this.interfaceNumber,
                  inEndpoint: this.inEndpoint,
                  outEndpoint: this.outEndpoint,
                  alternateSetting: alt.alternateSetting,
                });

                break;
              } else {
                // Release interface if endpoints not found
                await this.device.releaseInterface(this.interfaceNumber);
                this.interfaceNumber = null;
              }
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
            interfacesChecked: configuration.interfaces.length,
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
        configuration: configuration.configurationValue || null,
      });

      getWebUsb()?.addEventListener?.("disconnect", this.onUsbDisconnect);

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
    getWebUsb()?.removeEventListener?.("disconnect", this.onUsbDisconnect);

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

    if (this.device?.opened) {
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

    this.resetState();

    this.log.info("WebUSB device disconnected", {
      operation: "disconnect",
    });
  }

  /**
   * Register a handler called when the dongle is unplugged or the read loop
   * finds the device gone. The adapter is reset; connect() is needed again.
   */
  onDisconnect(handler: () => void): void {
    this.disconnectHandlers.push(handler);
  }

  private resetState(): void {
    this.device = null;
    this.interfaceNumber = null;
    this.inEndpoint = null;
    this.outEndpoint = null;
  }

  private handleDeviceLost(reason: string): void {
    if (!this.device) return;
    this.log.warn("WebUSB device lost", { operation: "handleDeviceLost", reason });
    this.isReading = false;
    getWebUsb()?.removeEventListener?.("disconnect", this.onUsbDisconnect);
    this.resetState();
    for (const handler of this.disconnectHandlers) {
      try {
        handler();
      } catch (error) {
        this.log.warn("Error in WebUSB disconnect handler", {
          operation: "handleDeviceLost",
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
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
      const result = await this.device!.transferOut(this.outEndpoint, buffer);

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
      vendorId: `0x${this.device!.vendorId.toString(16).padStart(4, "0")}`,
      productId: `0x${this.device!.productId.toString(16).padStart(4, "0")}`,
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
      // Check if device is still connected and interface is claimed
      if (!this.device!.opened) {
        this.log.error("WebUSB device is not open", {
          operation: "readNext",
          endpoint: this.inEndpoint,
        });
        this.handleDeviceLost("WebUSB device is not open");
        return;
      }

      const result = await this.device!.transferIn(this.inEndpoint, 64);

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
        await this.device!.clearHalt("in", this.inEndpoint);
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
      const errorMessage = error instanceof Error ? error.message : String(error);

      // Pending transfer aborted by an intentional disconnect()
      if (!this.isReading) return;

      // Device unplugged: stop reading instead of retrying forever
      if ((error as { name?: string } | null)?.name === "NotFoundError" || !this.device?.opened) {
        this.handleDeviceLost(errorMessage);
        return;
      }

      // Check if this is the specific interface error we're seeing
      if (errorMessage.includes("not part of a claimed and selected alternate interface")) {
        this.log.error("WebUSB interface error - interface may not be properly claimed", {
          operation: "readNext",
          endpoint: this.inEndpoint,
          error: errorMessage,
        });
        this.isReading = false;
        // Try to reconnect the interface
        setTimeout(() => this.handleInterfaceError(), 100);
        return;
      }

      this.log.error(
        "WebUSB read error",
        {
          operation: "readNext",
          endpoint: this.inEndpoint,
          error: errorMessage,
        },
        error instanceof Error ? error : new Error(errorMessage),
      );

      // Continue reading on error to maintain connection (but with longer delay for interface errors)
      if (this.isReading) {
        setTimeout(() => this.readNext(), 100);
      }
    }
  }

  /**
   * Handle interface-related errors by attempting to reconnect
   */
  private async handleInterfaceError(): Promise<void> {
    this.log.info("Attempting to recover from WebUSB interface error", {
      operation: "handleInterfaceError",
      interfaceNumber: this.interfaceNumber,
    });

    try {
      // Release and re-claim the interface
      if (this.interfaceNumber !== null && this.device) {
        await this.device!.releaseInterface(this.interfaceNumber);
        await this.device!.claimInterface(this.interfaceNumber);
        this.log.info("WebUSB interface recovered", {
          operation: "handleInterfaceError",
          interfaceNumber: this.interfaceNumber,
        });
      }
    } catch (error) {
      this.log.error("Failed to recover WebUSB interface", {
        operation: "handleInterfaceError",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
}
