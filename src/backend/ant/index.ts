/**
 * ANT+ FE Broadcasting Module
 * Main exports for ANT+ Fitness Equipment broadcasting functionality
 */

export { AntFeBroadcaster } from "./broadcaster.js";
export { loadAntConfig, getConfigSummary } from "./config.js";
export { AntWebSocketManager } from "./websocket.js";
export { AntUsbDevice } from "./usb.js";
export { logger, LogLevel } from "./logger.js";

// USB abstraction exports
export type {
  IUsbDevice,
  IUsbDeviceFactory,
  UsbDeviceInfo,
  UsbAdapterConfig,
  UsbImplementation,
} from "./usb-abstraction.js";
export { NodeUsbAdapter } from "./node-usb-adapter.js";
export { WebUsbAdapter } from "./webusb-adapter.js";
export { UsbMessageProcessor, BaseUsbAdapter } from "./usb-common.js";

export type {
  AntConfig,
  AntBroadcasterState,
  AntFeModel,
  AntDeviceInfo,
  AntStatus,
} from "./types.js";

export { ANT, FE_STATE, FE_TYPES, DATA_PAGES, DEFAULT_CONFIG } from "./constants.js";
