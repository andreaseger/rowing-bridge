import { test, expect } from "bun:test";

import { FE_STATE } from "../backend/ant/constants.js";
import { mapTelemetryToAntModel, AntUtils } from "../backend/ant/mapper.js";
import type { AntFeModel } from "../backend/ant/types.js";
import type { Telemetry } from "../frontend/common/telemetry.js";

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
    elapsed_s: 0,
    distance_m: 0,
    speed_ms: 0,
    heartRate_bpm: 0xff,
    strokeRate_spm: 0,
    power_w: 0,
    strokeCount: 0,
    resistance_pct: 20,
    strokeLength_m: 1.2,
    feState: FE_STATE.READY,
    lapToggle: 0,
    tick: 0,
    running: false,
  };
}

test("mapTelemetryToAntModel updates all telemetry fields", () => {
  const telemetry: Telemetry = {
    timestamp_ms: 1640995200000,
    strokeRate_spm: 24,
    strokeCount: 100,
    distance_m: 500,
    elapsedTime_s: 120,
    speed_ms: 2.5,
    power_w: 180,
    heartRate_bpm: 150,
    strokeLength_m: 1.5,
  };

  const currentModel = createTestFeModel();
  const updatedModel = mapTelemetryToAntModel(telemetry, currentModel);

  expect(updatedModel.elapsed_s).toBe(120);
  expect(updatedModel.distance_m).toBe(500);
  expect(updatedModel.speed_ms).toBe(2.5);
  expect(updatedModel.heartRate_bpm).toBe(0xff); // Always invalid - heart rate is webapp-only
  expect(updatedModel.strokeRate_spm).toBe(24);
  expect(updatedModel.power_w).toBe(180);
  expect(updatedModel.strokeCount).toBe(100);
  expect(updatedModel.strokeLength_m).toBe(1.5);
  expect(updatedModel.feState).toBe(FE_STATE.IN_USE); // Active because strokeRate > 0
});

test("mapTelemetryToAntModel handles missing optional fields", () => {
  const telemetry: Telemetry = {
    timestamp_ms: 1640995200000,
    strokeRate_spm: 0,
    strokeCount: 50,
  };

  const currentModel = createTestFeModel();
  currentModel.distance_m = 250;
  currentModel.power_w = 100;

  const updatedModel = mapTelemetryToAntModel(telemetry, currentModel);

  // Required fields updated
  expect(updatedModel.strokeRate_spm).toBe(0);
  expect(updatedModel.strokeCount).toBe(50);

  // Optional fields preserved from current model
  expect(updatedModel.distance_m).toBe(250);
  expect(updatedModel.power_w).toBe(100);

  // Heart rate defaults to invalid when not provided
  expect(updatedModel.heartRate_bpm).toBe(0xff);

  // State should be IN_USE since stroke count increased from 0 to 50
  expect(updatedModel.feState).toBe(FE_STATE.IN_USE);
});

test("FE state derivation from telemetry", () => {
  const currentModel = createTestFeModel();

  // Test IN_USE with stroke rate
  const activeStroking: Telemetry = {
    timestamp_ms: Date.now(),
    strokeRate_spm: 20,
    strokeCount: 10,
  };
  let result = mapTelemetryToAntModel(activeStroking, currentModel);
  expect(result.feState).toBe(FE_STATE.IN_USE);

  // Test IN_USE with power
  const activePower: Telemetry = {
    timestamp_ms: Date.now(),
    strokeRate_spm: 0,
    strokeCount: 10,
    power_w: 150,
  };
  result = mapTelemetryToAntModel(activePower, currentModel);
  expect(result.feState).toBe(FE_STATE.IN_USE);

  // Test IN_USE with increasing stroke count
  currentModel.strokeCount = 5;
  const increasingStrokes: Telemetry = {
    timestamp_ms: Date.now(),
    strokeRate_spm: 0,
    strokeCount: 10,
  };
  result = mapTelemetryToAntModel(increasingStrokes, currentModel);
  expect(result.feState).toBe(FE_STATE.IN_USE);

  // Test READY state with no activity
  const noActivity: Telemetry = {
    timestamp_ms: Date.now(),
    strokeRate_spm: 0,
    strokeCount: 10,
    power_w: 5, // Low power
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
  expect(AntUtils.encodeSpeed(0)).toEqual([0x00, 0x00]);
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

test("Resistance derivation from power", () => {
  const currentModel = createTestFeModel();

  // Test with moderate power
  const moderatePower: Telemetry = {
    timestamp_ms: Date.now(),
    strokeRate_spm: 20,
    strokeCount: 10,
    power_w: 200, // Should be ~50% resistance (200/400)
  };

  const result = mapTelemetryToAntModel(moderatePower, currentModel);
  expect(result.resistance_pct).toBe(50);

  // Test with high power (should be clamped)
  const highPower: Telemetry = {
    timestamp_ms: Date.now(),
    strokeRate_spm: 20,
    strokeCount: 10,
    power_w: 500, // Should be clamped to 100%
  };

  const result2 = mapTelemetryToAntModel(highPower, currentModel);
  expect(result2.resistance_pct).toBe(100);

  // Test with no power (should preserve current)
  const noPower: Telemetry = {
    timestamp_ms: Date.now(),
    strokeRate_spm: 20,
    strokeCount: 10,
  };

  const result3 = mapTelemetryToAntModel(noPower, currentModel);
  expect(result3.resistance_pct).toBe(currentModel.resistance_pct);
});
