/**
 * ANT+ Protocol Constants
 * Based on ANT Message Protocol and Device Profile documentation
 */

export const ANT = {
  // Frame constants
  SYNC: 0xa4,

  // Command IDs
  ASSIGN_CHANNEL: 0x42,
  SET_CHANNEL_PERIOD: 0x43,
  SET_CHANNEL_SEARCH_TIMEOUT: 0x44,
  SET_CHANNEL_RF_FREQ: 0x45,
  SET_NETWORK_KEY: 0x46,
  SET_TX_POWER: 0x47,
  SYSTEM_RESET: 0x4a,
  OPEN_CHANNEL: 0x4b,
  CLOSE_CHANNEL: 0x4c,
  REQUEST: 0x4d,
  BROADCAST_DATA: 0x4e,
  ACK_DATA: 0x4f,
  BURST_DATA: 0x50,
  SET_CHANNEL_ID: 0x51,
  CHANNEL_STATUS: 0x52,
  UNASSIGN_CHANNEL: 0x41,

  // Channel configuration
  NETWORK_NUMBER: 0x00,
  CHANNEL_NUMBER: 0x00,
  CHANNEL_TYPE_MASTER: 0x10,
  RF_FREQ_2457: 57,
  PERIOD_4HZ: 8192,

  // Device types
  DEVICE_TYPE_FE: 0x11,
} as const;

export const ANT_USB_FILTERS = [
  { vendorId: 0x0fcf, productId: 0x1006 },
  { vendorId: 0x0fcf, productId: 0x1008 },
  { vendorId: 0x0fcf, productId: 0x1009 },
  { vendorId: 0x0fcf, productId: 0x1011 },
] as const;

/**
 * ANT+ Fitness Equipment Types
 * Per Table 8-4 in ANT+ Device Profile
 */
export const FE_TYPES = {
  TREADMILL: 19,
  ELLIPTICAL: 20,
  ROWER: 22,
  CLIMBER: 23,
  NORDIC: 24,
  TRAINER: 25,
} as const;

/**
 * ANT+ Fitness Equipment States
 * Per Table 8-5 in ANT+ Device Profile
 */
export const FE_STATE = {
  ASLEEP: 1,
  READY: 2,
  IN_USE: 3,
  FINISHED: 4,
} as const;

/**
 * ANT+ Data Page Numbers
 */
export const DATA_PAGES = {
  GENERAL_FE_DATA: 0x10, // Page 16: General FE Data
  GENERAL_SETTINGS: 0x11, // Page 17: General Settings
  SPECIFIC_ROWER_DATA: 0x16, // Page 22: Specific Rower Data
  MANUFACTURER_ID: 0x50, // Page 80: Manufacturer's Identification
  PRODUCT_INFO: 0x51, // Page 81: Product Information
  FE_CAPABILITIES: 0x36, // Page 54: FE Capabilities
} as const;

/**
 * Default configuration values for ANT+ FE broadcasting
 */
export const DEFAULT_CONFIG = {
  MANUFACTURER_ID: 1, // Garmin/Generic
  PRODUCT_ID: 1, // Generic product
  HW_REVISION: 1,
  SW_MAIN: 1,
  SW_SUPPLEMENTAL: 0,
  DEVICE_NUMBER: 13555, // Default device number
  TX_TYPE: 0x05, // Transmission type for FE profile
  TX_POWER: 0x03, // 0 dBm
  BROADCAST_INTERVAL_MS: 250, // 4 Hz broadcast rate
  NETWORK_KEY: new Uint8Array([0xb9, 0xa5, 0x21, 0xfb, 0xbd, 0x72, 0xc3, 0x45]),
} as const;
