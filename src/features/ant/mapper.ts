/**
 * ANT+ FE Data Mapper
 * Converts telemetry data to ANT+ FE model and frame formats
 */

import { FE_STATE } from "./constants";
import type { AntFeModel } from "./types";
import type { Telemetry } from "../common/telemetry";

/**
 * Maps unified telemetry data to ANT+ FE model
 */
export function mapTelemetryToAntModel(telemetry: Telemetry, currentModel: AntFeModel): AntFeModel {
  return {
    ...currentModel,

    // Update telemetry values from incoming data
    elapsed_s: telemetry.elapsedTimeSeconds ?? currentModel.elapsed_s,
    distance_m:
      typeof telemetry.distanceMeters === "number"
        ? telemetry.distanceMeters
        : currentModel.distance_m,

    strokeRate_spm: telemetry.strokeRateSpm,
    power_w: telemetry.powerWatts ?? currentModel.power_w,
    strokeCount: telemetry.strokeCount,
    // semantics of Strokelength in ANT+ might be different from the one in the telemetry
    strokeLength_m: telemetry.strokeLengthMeters ?? currentModel.strokeLength_m,

    // Derived data
    speed_ms: telemetry.speedMetersPerSecond ?? currentModel.speed_ms,
    // State management based on data activity
    feState: deriveFitnessEquipmentState(telemetry, currentModel),
  };
}

/**
 * Derives fitness equipment state from telemetry data
 */
function deriveFitnessEquipmentState(
  telemetry: Telemetry,
  currentModel: AntFeModel,
): (typeof FE_STATE)[keyof typeof FE_STATE] {
  // If we have recent stroke rate data, consider the equipment in use
  if (telemetry.strokeRateSpm > 0) {
    return FE_STATE.IN_USE;
  }

  // If power is being generated, equipment is in use
  if (telemetry.powerWatts && telemetry.powerWatts > 10) {
    return FE_STATE.IN_USE;
  }

  // If stroke count is increasing, equipment is in use
  if (telemetry.strokeCount > currentModel.strokeCount) {
    return FE_STATE.IN_USE;
  }

  // Default to ready state
  return FE_STATE.READY;
}

/**
 * Utility functions for ANT+ encoding
 */
export const AntUtils = {
  /**
   * Clamps value between min and max
   */
  clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
  },

  /**
   * Converts number to little-endian 16-bit array
   */
  u16le(n: number): [number, number] {
    return [n & 0xff, (n >> 8) & 0xff];
  },

  /**
   * Converts number to signed little-endian 16-bit array
   */
  s16le(n: number): [number, number] {
    return AntUtils.u16le(n & 0xffff);
  },

  /**
   * Converts meters/second to ANT+ speed encoding (0.001 m/s units)
   */
  encodeSpeed(speed_ms: number): [number, number] {
    const encoded = Math.floor(speed_ms * 1000);
    if (Number.isFinite(encoded) && encoded >= 0 && encoded <= 65534) {
      return AntUtils.u16le(encoded);
    }
    return [0xff, 0xff]; // Invalid
  },

  /**
   * Encodes stroke length in 0.01m units
   */
  encodeStrokeLength(length_m: number): number {
    if (Number.isFinite(length_m) && length_m > 0 && length_m <= 2.54) {
      return AntUtils.clamp(Math.round(length_m * 100), 0, 254);
    }
    return 0xff; // Invalid
  },

  /**
   * Encodes resistance as percentage in 0.5% units
   */
  encodeResistance(resistance_pct: number): number {
    return AntUtils.clamp(Math.round(resistance_pct * 2), 0, 200);
  },
};
