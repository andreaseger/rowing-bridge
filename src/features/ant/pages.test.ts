import { test, expect } from "bun:test";

import { FE_STATE, FE_TYPES, DATA_PAGES } from "./constants";
import {
  buildPage16,
  buildPage17,
  buildPage22,
  buildPage80,
  buildPage81,
  buildPage54,
  getPageBuilder,
} from "./pages";
import type { AntFeModel } from "./types";

// Helper to create test FE model
function createTestFeModel(): AntFeModel {
  return {
    deviceNumber: 13555,
    manufacturerId: 118, // WaterRower
    productId: 5,
    hwRevision: 2,
    swMain: 3,
    swSupplemental: 1,
    serial32: 0x12345678,
    elapsedTimeSeconds: 125.75, // 125.75 seconds = 503 ticks (125.75 * 4)
    distanceMeters: 300.5,
    speedMetersPerSecond: 2.8,
    heartRateBpm: 0xff, // Always invalid - heart rate is webapp-only
    strokeRateSpm: 24,
    powerWatts: 180,
    strokeCount: 50,
    resistancePct: 30,
    strokeLengthMeters: 1.25,
    feState: FE_STATE.IN_USE,
    lapToggle: 1,
    tick: 100,
    running: true,
  };
}

test("buildPage16 - General FE Data", () => {
  const model = createTestFeModel();
  const page = buildPage16(model);

  expect(page.length).toBe(8);
  expect(page[0]).toBe(DATA_PAGES.GENERAL_FE_DATA); // Page number

  // Equipment type: ROWER (22)
  expect(page[1]).toBe(FE_TYPES.ROWER);

  // Elapsed time: 125.75s = 503 ticks (0.25s each), mod 256 = 247
  expect(page[2]).toBe(247);

  // Distance: 300.5m, mod 256 = 44
  expect(page[3]).toBe(44);

  // Speed: 2.8 m/s = 2800 in 0.001 m/s units = 0x0AF0
  expect(page[4]).toBe(0xf0); // Low byte
  expect(page[5]).toBe(0x0a); // High byte

  // Heart rate: Always invalid (0xFF)
  expect(page[6]).toBe(0xff);

  // Byte 7: FE state (IN_USE=3) + lap toggle (1) = 0x3B (high nibble) + capabilities (0x04)
  // High nibble: (1 << 3) | 3 = 0x0B, shifted left 4 = 0xB0
  // Low nibble: distance enabled (bit 2) = 0x04
  expect(page[7]).toBe(0xb4);
});

test("buildPage22 - Specific Rower Data", () => {
  const model = createTestFeModel();
  const page = buildPage22(model);

  expect(page.length).toBe(8);
  expect(page[0]).toBe(DATA_PAGES.SPECIFIC_ROWER_DATA); // Page number

  // Reserved bytes
  expect(page[1]).toBe(0xff);
  expect(page[2]).toBe(0xff);

  // Stroke count: 50, mod 256 = 50
  expect(page[3]).toBe(50);

  // Cadence (stroke rate): 24 spm
  expect(page[4]).toBe(24);

  // Power: 180W = 0x00B4
  expect(page[5]).toBe(0xb4); // Low byte
  expect(page[6]).toBe(0x00); // High byte

  // Byte 7: capabilities (0x01) + FE state nibble (0xB0)
  expect(page[7]).toBe(0xb1);
});

test("buildPage17 - General Settings", () => {
  const model = createTestFeModel();
  const page = buildPage17(model);

  expect(page.length).toBe(8);
  expect(page[0]).toBe(DATA_PAGES.GENERAL_SETTINGS); // Page number

  // Reserved bytes
  expect(page[1]).toBe(0xff);
  expect(page[2]).toBe(0xff);

  // Stroke length: 1.25m = 125 in 0.01m units
  expect(page[3]).toBe(125);

  // Incline (not applicable to rower)
  expect(page[4]).toBe(0xff);
  expect(page[5]).toBe(0x7f);

  // Resistance: 30% = 60 in 0.5% units
  expect(page[6]).toBe(60);

  // Byte 7: FE state nibble only (0xB0)
  expect(page[7]).toBe(0xb0);
});

test("buildPage80 - Manufacturer's Identification", () => {
  const model = createTestFeModel();
  const page = buildPage80(model);

  expect(page.length).toBe(8);
  expect(page[0]).toBe(DATA_PAGES.MANUFACTURER_ID); // Page number

  // HW revision
  expect(page[1]).toBe(2);

  // Manufacturer ID: 118 = 0x0076
  expect(page[2]).toBe(0x76); // Low byte
  expect(page[3]).toBe(0x00); // High byte

  // Product ID: 5 = 0x0005
  expect(page[4]).toBe(0x05); // Low byte
  expect(page[5]).toBe(0x00); // High byte

  // Reserved
  expect(page[6]).toBe(0xff);

  // FE state nibble (0xB0)
  expect(page[7]).toBe(0xb0);
});

test("buildPage81 - Product Information", () => {
  const model = createTestFeModel();
  const page = buildPage81(model);

  expect(page.length).toBe(8);
  expect(page[0]).toBe(DATA_PAGES.PRODUCT_INFO); // Page number

  // SW revisions
  expect(page[1]).toBe(1); // Supplemental
  expect(page[2]).toBe(3); // Main

  // Serial number: 0x12345678
  expect(page[3]).toBe(0x78); // Byte 0
  expect(page[4]).toBe(0x56); // Byte 1
  expect(page[5]).toBe(0x34); // Byte 2
  expect(page[6]).toBe(0x12); // Byte 3

  // FE state nibble (0xB0)
  expect(page[7]).toBe(0xb0);
});

test("buildPage54 - FE Capabilities", () => {
  const model = createTestFeModel();
  const page = buildPage54(model);

  expect(page.length).toBe(8);
  expect(page[0]).toBe(DATA_PAGES.FE_CAPABILITIES); // Page number

  // Reserved bytes
  expect(page[1]).toBe(0xff);
  expect(page[2]).toBe(0xff);
  expect(page[3]).toBe(0xff);
  expect(page[4]).toBe(0xff);

  // Maximum resistance (not supported)
  expect(page[5]).toBe(0xff);
  expect(page[6]).toBe(0xff);

  // Capabilities: no control modes (0x00) + FE state nibble (0xB0)
  expect(page[7]).toBe(0xb0);
});

test("FE state nibble encoding", () => {
  const model = createTestFeModel();

  // Test different states without lap toggle
  model.lapToggle = 0;

  model.feState = FE_STATE.READY;
  let page = buildPage16(model);
  expect(page[7]! & 0xf0).toBe(0x20); // 0010 0000 (state 2 << 4)

  model.feState = FE_STATE.IN_USE;
  page = buildPage16(model);
  expect(page[7]! & 0xf0).toBe(0x30); // 0011 0000 (state 3 << 4)

  model.feState = FE_STATE.FINISHED;
  page = buildPage16(model);
  expect(page[7]! & 0xf0).toBe(0x40); // 0100 0000 (state 4 << 4)

  // Test with lap toggle
  model.lapToggle = 1;
  model.feState = FE_STATE.IN_USE;
  page = buildPage16(model);
  expect(page[7]! & 0xf0).toBe(0xb0); // 1011 0000 (lap=1, state=3)
});

test("getPageBuilder function", () => {
  expect(getPageBuilder(DATA_PAGES.GENERAL_FE_DATA)).toBe(buildPage16);
  expect(getPageBuilder(DATA_PAGES.GENERAL_SETTINGS)).toBe(buildPage17);
  expect(getPageBuilder(DATA_PAGES.SPECIFIC_ROWER_DATA)).toBe(buildPage22);
  expect(getPageBuilder(DATA_PAGES.MANUFACTURER_ID)).toBe(buildPage80);
  expect(getPageBuilder(DATA_PAGES.PRODUCT_INFO)).toBe(buildPage81);
  expect(getPageBuilder(DATA_PAGES.FE_CAPABILITIES)).toBe(buildPage54);
  expect(getPageBuilder(0xff)).toBe(null); // Unknown page
});

test("Page data consistency across different states", () => {
  const model = createTestFeModel();

  // Test that all pages include the same FE state information
  model.feState = FE_STATE.READY;
  model.lapToggle = 0;

  const page16 = buildPage16(model);
  const page17 = buildPage17(model);
  const page22 = buildPage22(model);
  const page80 = buildPage80(model);
  const page81 = buildPage81(model);
  const page54 = buildPage54(model);

  // All pages should have the same high nibble (FE state)
  const expectedHighNibble = 0x20; // READY state << 4
  expect(page16[7]! & 0xf0).toBe(expectedHighNibble);
  expect(page17[7]! & 0xf0).toBe(expectedHighNibble);
  expect(page22[7]! & 0xf0).toBe(expectedHighNibble);
  expect(page80[7]! & 0xf0).toBe(expectedHighNibble);
  expect(page81[7]! & 0xf0).toBe(expectedHighNibble);
  expect(page54[7]! & 0xf0).toBe(expectedHighNibble);
});

test("Edge cases and boundary values", () => {
  const model = createTestFeModel();

  // Test maximum values
  model.elapsedTimeSeconds = 255 * 0.25; // Max for rollover
  model.distanceMeters = 255; // Max for rollover
  model.speedMetersPerSecond = 65.534; // Max valid speed
  model.heartRateBpm = 254; // Max valid HR
  model.strokeRateSpm = 254; // Max valid cadence
  model.powerWatts = 65534; // Max valid power
  model.strokeCount = 255; // Max for rollover
  model.resistancePct = 100; // Max resistance
  model.strokeLengthMeters = 2.54; // Max valid length

  const page16 = buildPage16(model);
  const page17 = buildPage17(model);
  const page22 = buildPage22(model);

  // Check that values are properly encoded
  expect(page16[2]).toBe(255); // Elapsed ticks
  expect(page16[3]).toBe(255); // Distance
  expect(page16[4]).toBe(0xfe); // Speed low
  expect(page16[5]).toBe(0xff); // Speed high
  expect(page16[6]).toBe(254); // Heart rate

  expect(page22[3]).toBe(255); // Stroke count
  expect(page22[4]).toBe(254); // Cadence
  expect(page22[5]).toBe(0xfe); // Power low
  expect(page22[6]).toBe(0xff); // Power high

  expect(page17[3]).toBe(254); // Stroke length
  expect(page17[6]).toBe(200); // Resistance

  // Test invalid values
  model.speedMetersPerSecond = -1; // Invalid
  model.heartRateBpm = 0xff; // Invalid
  model.strokeLengthMeters = 0; // Invalid

  const invalidPage16 = buildPage16(model);
  const invalidPage17 = buildPage17(model);

  expect(invalidPage16[4]).toBe(0xff); // Invalid speed
  expect(invalidPage16[5]).toBe(0xff);
  expect(invalidPage16[6]).toBe(0xff); // Invalid HR
  expect(invalidPage17[3]).toBe(0xff); // Invalid stroke length
});
