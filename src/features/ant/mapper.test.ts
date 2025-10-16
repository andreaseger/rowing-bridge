import { test, expect } from "bun:test";

import { FE_STATE } from "./constants";
import { mapTelemetryToAntModel, AntUtils } from "./mapper";
import type { AntFeModel } from "./types";
import type { Telemetry } from "../common/telemetry";

// Helper to create test FE model
function createTestFeModel(): AntFeModel {
  return {
    deviceNumber: 13555,
    manufacturerId: 1,
    productId: 1,
    hwRevision: 1,
    swMain: 1,
    swSupplemental: 0,
    serial32: 123456789,
    elapsedTimeSeconds: 0,
    distanceMeters: 0,
    speedMetersPerSecond: 0,
    heartRateBpm: 0xff,
    strokeRateSpm: 0,
    powerWatts: 0,
    strokeCount: 0,
    resistancePct: 20,
    strokeLengthMeters: 1.2,
    feState: FE_STATE.READY,
    lapToggle: 0,
    tick: 0,
    running: false,
  };
}

test("mapTelemetryToAntModel updates all telemetry fields", () => {
  const telemetry: Telemetry = {
    timestampMs: 1640995200000,
    strokeRateSpm: 24,
    strokeCount: 100,
    distanceMeters: 500,
    elapsedTimeSeconds: 120,
    paceSecondsPer500m: 100,
    powerWatts: 180,
    speedMetersPerSecond: 5,
    strokeLengthMeters: 1.5,
  };

  const currentModel = createTestFeModel();
  const updatedModel = mapTelemetryToAntModel(telemetry, currentModel);

  expect(updatedModel.elapsedTimeSeconds).toBe(120);
  expect(updatedModel.distanceMeters).toBe(500);
  expect(updatedModel.speedMetersPerSecond).toBe(5);
  expect(updatedModel.strokeRateSpm).toBe(24);
  expect(updatedModel.powerWatts).toBe(180);
  expect(updatedModel.strokeCount).toBe(100);
  expect(updatedModel.strokeLengthMeters).toBe(1.5);
  expect(updatedModel.feState).toBe(FE_STATE.IN_USE); // Active because strokeRate > 0
});

test("mapTelemetryToAntModel handles missing optional fields", () => {
  const telemetry: Telemetry = {
    timestampMs: 1640995200000,
    strokeRateSpm: 0,
    strokeCount: 50,
  };

  const currentModel = createTestFeModel();
  currentModel.distanceMeters = 250;
  currentModel.powerWatts = 100;

  const updatedModel = mapTelemetryToAntModel(telemetry, currentModel);

  // Required fields updated
  expect(updatedModel.strokeRateSpm).toBe(0);
  expect(updatedModel.strokeCount).toBe(50);

  // Optional fields preserved from current model
  expect(updatedModel.distanceMeters).toBe(250);
  expect(updatedModel.powerWatts).toBe(100);

  // Heart rate defaults to invalid when not provided
  expect(updatedModel.heartRateBpm).toBe(0xff);

  // State should be IN_USE since stroke count increased from 0 to 50
  expect(updatedModel.feState).toBe(FE_STATE.IN_USE);
});

test("FE state derivation from telemetry", () => {
  const currentModel = createTestFeModel();

  // Test IN_USE with stroke rate
  const activeStroking: Telemetry = {
    timestampMs: Date.now(),
    strokeRateSpm: 20,
    strokeCount: 10,
  };
  let result = mapTelemetryToAntModel(activeStroking, currentModel);
  expect(result.feState).toBe(FE_STATE.IN_USE);

  // Test IN_USE with power
  const activePower: Telemetry = {
    timestampMs: Date.now(),
    strokeRateSpm: 0,
    strokeCount: 10,
    powerWatts: 150,
  };
  result = mapTelemetryToAntModel(activePower, currentModel);
  expect(result.feState).toBe(FE_STATE.IN_USE);

  // Test IN_USE with increasing stroke count
  currentModel.strokeCount = 5;
  const increasingStrokes: Telemetry = {
    timestampMs: Date.now(),
    strokeRateSpm: 0,
    strokeCount: 10,
  };
  result = mapTelemetryToAntModel(increasingStrokes, currentModel);
  expect(result.feState).toBe(FE_STATE.IN_USE);

  // Test READY state with no activity
  const noActivity: Telemetry = {
    timestampMs: Date.now(),
    strokeRateSpm: 0,
    strokeCount: 10,
    powerWatts: 5, // Low power
  };
  currentModel.strokeCount = 10; // Same count
  result = mapTelemetryToAntModel(noActivity, currentModel);
  expect(result.feState).toBe(FE_STATE.READY);
});

test("AntUtils.clamp function", () => {
  expect(AntUtils.clamp(5, 0, 10)).toBe(5);
  expect(AntUtils.clamp(-5, 0, 10)).toBe(0);
  expect(AntUtils.clamp(15, 0, 10)).toBe(10);
  expect(AntUtils.clamp(0, 0, 10)).toBe(0);
  expect(AntUtils.clamp(10, 0, 10)).toBe(10);
});

test("AntUtils.u16le encoding", () => {
  expect(AntUtils.u16le(0x0000)).toEqual([0x00, 0x00]);
  expect(AntUtils.u16le(0x1234)).toEqual([0x34, 0x12]);
  expect(AntUtils.u16le(0xabcd)).toEqual([0xcd, 0xab]);
  expect(AntUtils.u16le(65535)).toEqual([0xff, 0xff]);
});

test("AntUtils.encodeSpeed function", () => {
  // Valid speeds
  expect(AntUtils.encodeSpeed(2.5)).toEqual([0xc4, 0x09]); // 2500 in little-endian
  expect(AntUtils.encodeSpeed(0)).toEqual([0xff, 0xff]); // don't send zero speed
  expect(AntUtils.encodeSpeed(65.534)).toEqual([0xfe, 0xff]); // Max valid

  // Invalid speeds
  expect(AntUtils.encodeSpeed(-1)).toEqual([0xff, 0xff]);
  expect(AntUtils.encodeSpeed(65.535)).toEqual([0xff, 0xff]);
  expect(AntUtils.encodeSpeed(NaN)).toEqual([0xff, 0xff]);
  expect(AntUtils.encodeSpeed(Infinity)).toEqual([0xff, 0xff]);
});

test("AntUtils.encodeStrokeLength function", () => {
  // Valid lengths
  expect(AntUtils.encodeStrokeLength(1.2)).toBe(120);
  expect(AntUtils.encodeStrokeLength(0.01)).toBe(1);
  expect(AntUtils.encodeStrokeLength(2.54)).toBe(254);

  // Invalid lengths
  expect(AntUtils.encodeStrokeLength(0)).toBe(0xff);
  expect(AntUtils.encodeStrokeLength(-1)).toBe(0xff);
  expect(AntUtils.encodeStrokeLength(3.0)).toBe(0xff);
  expect(AntUtils.encodeStrokeLength(NaN)).toBe(0xff);
});

test("AntUtils.encodeResistance function", () => {
  expect(AntUtils.encodeResistance(0)).toBe(0);
  expect(AntUtils.encodeResistance(50)).toBe(100); // 50% * 2
  expect(AntUtils.encodeResistance(100)).toBe(200); // 100% * 2
  expect(AntUtils.encodeResistance(150)).toBe(200); // Clamped to max
  expect(AntUtils.encodeResistance(-10)).toBe(0); // Clamped to min
});
