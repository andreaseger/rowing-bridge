/**
 * ANT+ FE Broadcasting Module
 * Main exports for ANT+ Fitness Equipment broadcasting functionality
 */

export { AntFeBroadcaster } from "./broadcaster.js";
export { loadAntConfig, getConfigSummary } from "./config.js";
export { AntWebSocketManager } from "./websocket.js";
export { logger, LogLevel } from "./logger.js";

export type {
  AntConfig,
  AntBroadcasterState,
  AntFeModel,
  AntDeviceInfo,
  AntStatus,
} from "./types.js";

export { ANT, FE_STATE, FE_TYPES, DATA_PAGES, DEFAULT_CONFIG } from "./constants.js";
