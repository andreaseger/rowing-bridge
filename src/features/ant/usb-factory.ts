/**
 * USB Adapter Factory
 * Creates the appropriate USB adapter based on configuration and environment
 */

import type { IUsbDevice, UsbAdapterConfig, UsbImplementation } from "./usb-abstraction.js";

/**
 * Creates a USB adapter based on the provided configuration
 */
export async function createUsbAdapter(config?: UsbAdapterConfig): Promise<IUsbDevice> {
  const implementation: UsbImplementation = config?.implementation || "node";

  switch (implementation) {
    // Disabled to make full frontend only build work - uncomment to enable Node.js USB
    // case "node": {
    //   // Dynamic import to avoid loading Node.js USB in browser environments
    //   // eslint-disable-next-line @typescript-eslint/naming-convention
    //   const { NodeUsbAdapter } = await import("./node-usb-adapter.js");
    //   return new NodeUsbAdapter();
    // }

    case "webusb": {
      // Dynamic import to avoid loading WebUSB in Node.js environments
      // eslint-disable-next-line @typescript-eslint/naming-convention
      const { WebUsbAdapter } = await import("./webusb-adapter.js");
      return new WebUsbAdapter();
    }

    default:
      throw new Error(`Unsupported USB implementation: ${implementation}`);
  }
}
