/**
 * Type definitions for ANT+ FE broadcasting
 */

import type { FE_STATE } from "./constants";

/**
 * ANT+ device configuration
 */
export interface AntConfig {
  networkKey: Uint8Array;
  deviceNumber: number;
  manufacturerId: number;
  productId: number;
  hwRevision: number;
  swMain: number;
  swSupplemental: number;
  lapDistanceMeters: number | false;
}

/**
 * ANT+ device information
 */
export interface AntDeviceInfo {
  vendorId: string;
  productId: string;
  deviceNumber: number;
  manufacturerId: number;
}

/**
 * ANT+ broadcasting status
 */
export type AntStatus = "disconnected" | "connected" | "broadcasting" | "error";

/**
 * ANT+ broadcaster state
 */
export interface AntBroadcasterState {
  status: AntStatus;
  deviceInfo: AntDeviceInfo | null;
  lastBroadcast: Date | null;
  errorMessage: string | null;
  config: AntConfig | null;
}

/**
 * ANT+ FE (Fitness Equipment) telemetry model
 * Maps to ANT+ data pages 16, 17, and 22
 */
export interface AntFeModel {
  // Identity
  deviceNumber: number;
  manufacturerId: number;
  productId: number;
  hwRevision: number;
  swMain: number;
  swSupplemental: number;
  serial32: number;

  // Telemetry accumulators (per ANT+ spec units)
  elapsedTimeSeconds: number; // Full seconds (converted to 0.25s ticks)
  distanceMeters: number; // Accumulated meters (Byte3 rolls every 256m)
  speedMetersPerSecond: number; // Instantaneous m/s (0.001 m/s encoded)
  heartRateBpm: number; // 0xFF = invalid
  strokeRateSpm: number; // Strokes per minute
  powerWatts: number; // Instantaneous power in watts
  strokeCount: number; // Accumulated strokes

  // Settings (Page 17)
  resistancePct: number; // Percent of max, encoded in 0.5% steps
  strokeLengthMeters: number; // 0.01 m units, or 0xFF invalid

  // State and lap
  feState: (typeof FE_STATE)[keyof typeof FE_STATE];
  lapToggle: number; // Toggles on lap (0 or 1)

  // Scheduling
  tick: number;
  running: boolean;
}

/**
 * ANT USB message structure
 */
export interface AntMessage {
  sync: number;
  length: number;
  messageId: number;
  payload: Uint8Array;
  checksum: number;
}

/**
 * ANT+ data page builder function type
 */
export type DataPageBuilder = () => Uint8Array;
