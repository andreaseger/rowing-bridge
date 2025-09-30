/**
 * ANT+ FE Broadcasting Module
 * Main exports for ANT+ Fitness Equipment broadcasting functionality
 */

export { AntFeBroadcaster } from "./broadcaster";
export { loadAntConfig, getConfigSummary } from "./config";
export { AntUsbDevice } from "./usb";
export { logger, LogLevel } from "./logger";

// USB abstraction exports
export type {
  IUsbDevice,
  IUsbDeviceFactory,
  UsbDeviceInfo,
  UsbAdapterConfig,
  UsbImplementation,
} from "./usb-abstraction";
export { NodeUsbAdapter } from "./node-usb-adapter";
export { WebUsbAdapter } from "./webusb-adapter";
export { UsbMessageProcessor, BaseUsbAdapter } from "./usb-common";

export type { AntConfig, AntBroadcasterState, AntFeModel, AntDeviceInfo, AntStatus } from "./types";

export { ANT, FE_STATE, FE_TYPES, DATA_PAGES, DEFAULT_CONFIG } from "./constants";
