/**
 * Node.js USB Adapter
 * Wraps the existing Node.js usb library to implement the IUsbDevice interface
 */

import * as usb from "usb";

import { ANT_USB_FILTERS } from "./constants.js";
import type { IUsbDevice, UsbDeviceInfo } from "./usb-abstraction.js";
import { BaseUsbAdapter } from "./usb-common.js";

/**
 * Node.js USB device implementation
 */
export class NodeUsbAdapter extends BaseUsbAdapter implements IUsbDevice {
  private device: usb.Device | null = null;
  private interface: usb.Interface | null = null;
  private inEndpoint: usb.InEndpoint | null = null;
  private outEndpoint: usb.OutEndpoint | null = null;
  private isReading = false;

  constructor(deviceInfo?: UsbDeviceInfo) {
    super(deviceInfo);
  }

  /**
   * Connect to the USB device
   */
  async connect(): Promise<void> {
    this.log.debug("Starting Node.js USB device connection", {
      operation: "connect",
      deviceInfo: this.deviceInfo ? JSON.stringify(this.deviceInfo) : undefined,
    });

    // Find ANT+ device
    const devices = usb.getDeviceList();
    this.device = null;

    this.log.debug("Scanning USB devices", {
      operation: "connect",
      deviceCount: devices.length,
    });

    for (const device of devices) {
      const desc = device.deviceDescriptor;
      const isAntDevice = ANT_USB_FILTERS.some(
        (filter) => filter.vendorId === desc.idVendor && filter.productId === desc.idProduct,
      );

      if (isAntDevice) {
        this.device = device;
        this.log.info("Found ANT+ USB device", {
          operation: "connect",
          vendorId: `0x${desc.idVendor.toString(16).padStart(4, "0")}`,
          productId: `0x${desc.idProduct.toString(16).padStart(4, "0")}`,
        });
        break;
      }
    }

    if (!this.device) {
      const error = new Error("No ANT+ USB dongle found. Please connect an ANT+ device.");
      this.log.error(
        "ANT+ USB device not found",
        {
          operation: "connect",
          availableDevices: devices.length,
        },
        error,
      );
      throw error;
    }

    // Open device
    this.device.open();
    this.log.debug("ANT+ USB device opened successfully", {
      operation: "connect",
    });

    // Find suitable interface with bulk in/out endpoints
    const config = this.device.configDescriptor;
    if (!config) {
      const error = new Error("Device configuration not available");
      this.log.error(
        "ANT+ device configuration not available",
        {
          operation: "connect",
        },
        error,
      );
      throw error;
    }

    this.log.debug("Searching for bulk endpoints", {
      operation: "connect",
      interfaceCount: config.interfaces.length,
    });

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
      const error = new Error("No suitable bulk interface found on ANT+ device");
      this.log.error(
        "No suitable bulk interface found",
        {
          operation: "connect",
          interfacesChecked: config.interfaces.length,
        },
        error,
      );
      throw error;
    }

    // Claim interface
    this.interface = targetInterface;
    this.interface.claim();

    this.inEndpoint = inEp;
    this.outEndpoint = outEp;

    this.log.info("Node.js ANT+ USB device connected successfully", {
      operation: "connect",
      interfacesChecked: config.interfaces.length,
    });

    // Start reading
    this.startReading();
  }

  /**
   * Disconnect from the USB device
   */
  async disconnect(): Promise<void> {
    this.log.debug("Disconnecting from Node.js USB device", {
      operation: "disconnect",
      isReading: this.isReading,
    });

    this.isReading = false;

    if (this.interface) {
      try {
        this.interface.release(() => {
          this.log.debug("USB interface released successfully", {
            operation: "disconnect",
          });
        });
      } catch {
        this.log.warn("Error releasing USB interface", {
          operation: "disconnect",
        });
      }
    }

    if (this.device) {
      try {
        this.device.close();
        this.log.debug("USB device closed successfully", {
          operation: "disconnect",
        });
      } catch {
        this.log.warn("Error closing USB device", {
          operation: "disconnect",
        });
      }
    }

    this.device = null;
    this.interface = null;
    this.inEndpoint = null;
    this.outEndpoint = null;

    this.log.info("Node.js USB device disconnected", {
      operation: "disconnect",
    });
  }

  /**
   * Send an ANT message
   */
  async sendMessage(messageId: number, payload: number[] = []): Promise<void> {
    if (!this.outEndpoint) {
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

    this.log.debug("Sending ANT+ message", {
      operation: "sendMessage",
      messageId,
      payloadLength: payload.length,
      frameLength: frame.length,
    });

    return new Promise((resolve, reject) => {
      this.outEndpoint!.transfer(Buffer.from(frame), (error) => {
        if (error) {
          const usbError = new Error(`USB transfer failed: ${error.message}`);
          this.log.error(
            "ANT+ message send failed",
            {
              operation: "sendMessage",
              messageId,
              payloadLength: payload.length,
            },
            usbError,
          );
          reject(usbError);
        } else {
          this.log.debug("ANT+ message sent successfully", {
            operation: "sendMessage",
            messageId,
            payloadLength: payload.length,
          });
          resolve();
        }
      });
    });
  }

  /**
   * Get device information
   */
  getDeviceInfo(): UsbDeviceInfo | null {
    if (!this.device) return null;

    const desc = this.device.deviceDescriptor;
    return {
      vendorId: `0x${desc.idVendor.toString(16).padStart(4, "0")}`,
      productId: `0x${desc.idProduct.toString(16).padStart(4, "0")}`,
    };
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
        this.log.error(
          "USB read error",
          {
            operation: "readNext",
          },
          error instanceof Error ? error : new Error(String(error)),
        );
        return;
      }

      if (data && data.length > 0) {
        this.log.debug("Received USB data", {
          operation: "readNext",
          dataLength: data.length,
        });
        this.appendRxData(new Uint8Array(data));
      }

      // Continue reading
      if (this.isReading) {
        setImmediate(() => this.readNext());
      }
    });
  }
}
