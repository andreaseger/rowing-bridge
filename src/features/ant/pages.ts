/**
 * ANT+ FE Data Page Builders
 * Implements ANT+ Device Profile specifications for Fitness Equipment
 */

import { FE_TYPES, DATA_PAGES } from "./constants";
import { AntUtils } from "./mapper";
import type { AntFeModel } from "./types";

/**
 * Generates FE state nibble for data pages
 * Combines FE state (bits 0-2) and lap toggle (bit 3)
 */
function feStateNibble(model: AntFeModel): number {
  const state = model.feState & 0x07;
  const lap = model.lapToggle ? 0x08 : 0x00;
  return (lap | state) & 0x0f;
}

/**
 * Page 16: General FE Data (Table 8-7)
 * Contains elapsed time, distance, speed, heart rate, and capabilities
 */
export function buildPage16(model: AntFeModel): Uint8Array {
  const data = new Uint8Array(8);

  // Byte 0: Data Page Number
  data[0] = DATA_PAGES.GENERAL_FE_DATA;

  // Byte 1: Equipment Type (bits 0-4 = FE type value, 22 for rower)
  data[1] = FE_TYPES.ROWER & 0x1f;

  // Byte 2: Elapsed time in 0.25s ticks (rollover every 64s)
  const elapsedTicks = Math.floor(model.elapsedTimeSeconds * 4) & 0xff;
  data[2] = elapsedTicks;

  // Byte 3: Distance traveled in meters (rollover every 256m)
  data[3] = Math.floor(model.distanceMeters) & 0xff;

  // Bytes 4-5: Speed in 0.001 m/s units, 0xFFFF if invalid
  const [speedLow, speedHigh] = AntUtils.encodeSpeed(model.speedMetersPerSecond);
  data[4] = speedLow;
  data[5] = speedHigh;

  // Byte 6: Heart rate (0-254 bpm), 0xFF invalid
  data[6] = model.heartRateBpm & 0xff;

  // Byte 7: Capabilities (low nibble) + FE State (high nibble)
  // Capabilities bits: 0-1=HR source (0=unknown), 2=Distance enabled, 3=Virtual speed
  let capabilities = 0;
  capabilities |= 1 << 2; // Distance enabled
  data[7] = (feStateNibble(model) << 4) | (capabilities & 0x0f);

  return data;
}

/**
 * Page 22: Specific Rower Data (Table 8-19/20)
 * Contains stroke count, cadence (stroke rate), and instantaneous power
 */
export function buildPage22(model: AntFeModel): Uint8Array {
  const data = new Uint8Array(8);

  // Byte 0: Data Page Number (22 decimal = 0x16)
  data[0] = DATA_PAGES.SPECIFIC_ROWER_DATA;

  // Bytes 1-2: Reserved
  data[1] = 0xff;
  data[2] = 0xff;

  // Byte 3: Stroke Count (accumulated, rollover every 256)
  data[3] = Math.floor(model.strokeCount) & 0xff;

  // Byte 4: Cadence (strokes/min), 0xFF invalid
  const cadence = AntUtils.clamp(Math.floor(model.strokeRateSpm), 0, 254);
  data[4] = cadence;

  // Bytes 5-6: Instantaneous Power (W), 0xFFFF invalid
  const power = AntUtils.clamp(Math.floor(model.powerWatts), 0, 65534);
  const [powerLow, powerHigh] = AntUtils.u16le(power);
  data[5] = powerLow;
  data[6] = powerHigh;

  // Byte 7: Capabilities (low nibble) + FE State (high nibble)
  // Page 22 capabilities bit 0: Accumulated Strokes present
  const capabilities = 0x01;
  data[7] = (feStateNibble(model) << 4) | capabilities;

  return data;
}

/**
 * Page 17: General Settings (Table 8-11/12)
 * Contains cycle/stroke length, incline, and resistance level
 */
export function buildPage17(model: AntFeModel): Uint8Array {
  const data = new Uint8Array(8);

  // Byte 0: Data Page Number
  data[0] = DATA_PAGES.GENERAL_SETTINGS;

  // Bytes 1-2: Reserved
  data[1] = 0xff;
  data[2] = 0xff;

  // Byte 3: Cycle length (0.01m units). For rower: Stroke Length
  data[3] = AntUtils.encodeStrokeLength(model.strokeLengthMeters);

  // Bytes 4-5: Incline % in 0.01%, 0x7FFF invalid (not applicable to rower)
  data[4] = 0xff;
  data[5] = 0x7f;

  // Byte 6: Resistance Level: percentage of max in 0.5% units
  data[6] = AntUtils.encodeResistance(model.resistancePct);

  // Byte 7: Capabilities (reserved 0) + FE State nibble
  data[7] = feStateNibble(model) << 4;

  return data;
}

/**
 * Page 80: Manufacturer's Identification (Common page)
 * Contains hardware revision, manufacturer ID, and model number
 */
export function buildPage80(model: AntFeModel): Uint8Array {
  const data = new Uint8Array(8);

  // Byte 0: Data Page Number
  data[0] = DATA_PAGES.MANUFACTURER_ID;

  // Byte 1: HW Revision
  data[1] = model.hwRevision & 0xff;

  // Bytes 2-3: Manufacturer ID (little-endian)
  const [manufLow, manufHigh] = AntUtils.u16le(model.manufacturerId);
  data[2] = manufLow;
  data[3] = manufHigh;

  // Bytes 4-5: Model Number (Product ID, little-endian)
  const [prodLow, prodHigh] = AntUtils.u16le(model.productId);
  data[4] = prodLow;
  data[5] = prodHigh;

  // Byte 6: Reserved
  data[6] = 0xff;

  // Byte 7: FE State nibble in high nibble
  data[7] = feStateNibble(model) << 4;

  return data;
}

/**
 * Page 81: Product Information (Common page)
 * Contains software revision and 32-bit serial number
 */
export function buildPage81(model: AntFeModel): Uint8Array {
  const data = new Uint8Array(8);

  // Byte 0: Data Page Number
  data[0] = DATA_PAGES.PRODUCT_INFO;

  // Byte 1: SW Revision Supplemental
  data[1] = model.swSupplemental & 0xff;

  // Byte 2: SW Revision Main
  data[2] = model.swMain & 0xff;

  // Bytes 3-6: 32-bit Serial Number (little-endian)
  const serial = model.serial32 >>> 0; // Ensure unsigned 32-bit
  data[3] = serial & 0xff;
  data[4] = (serial >>> 8) & 0xff;
  data[5] = (serial >>> 16) & 0xff;
  data[6] = (serial >>> 24) & 0xff;

  // Byte 7: FE State nibble in high nibble
  data[7] = feStateNibble(model) << 4;

  return data;
}

/**
 * Page 54: FE Capabilities (Table 8-25)
 * Sent on request - indicates non-controllable rower
 */
export function buildPage54(model: AntFeModel): Uint8Array {
  const data = new Uint8Array(8);

  // Byte 0: Data Page Number
  data[0] = DATA_PAGES.FE_CAPABILITIES;

  // Bytes 1-4: Reserved
  data[1] = 0xff;
  data[2] = 0xff;
  data[3] = 0xff;
  data[4] = 0xff;

  // Bytes 5-6: Maximum Resistance (0xFFFF = not supported/invalid)
  data[5] = 0xff;
  data[6] = 0xff;

  // Byte 7: Capabilities Bit Field + FE State
  // No control modes supported (bits 0-2 all 0)
  // bit 0: Basic Resistance, bit 1: Target Power, bit 2: Simulation
  data[7] = feStateNibble(model) << 4;

  return data;
}

/**
 * Gets the appropriate data page builder for a given page number
 */
export function getPageBuilder(pageNumber: number): ((model: AntFeModel) => Uint8Array) | null {
  switch (pageNumber) {
    case DATA_PAGES.GENERAL_FE_DATA:
      return buildPage16;
    case DATA_PAGES.GENERAL_SETTINGS:
      return buildPage17;
    case DATA_PAGES.SPECIFIC_ROWER_DATA:
      return buildPage22;
    case DATA_PAGES.MANUFACTURER_ID:
      return buildPage80;
    case DATA_PAGES.PRODUCT_INFO:
      return buildPage81;
    case DATA_PAGES.FE_CAPABILITIES:
      return buildPage54;
    default:
      return null;
  }
}
