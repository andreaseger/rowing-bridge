import { test, expect } from "bun:test";

import { parseHeartRateMeasurement } from "./parser";

test("parseHeartRateMeasurement decodes uint8 heart rate", () => {
  // Flags: 0x00 = uint8 HR format
  // HR: 145 bpm
  const bytes = [0x00, 145];
  const dv = new DataView(new Uint8Array(bytes).buffer);
  const result = parseHeartRateMeasurement(dv);

  expect(result.heartRateBpm).toBe(145);
  expect(result.sensorContactDetected).toBe(false);
  expect(result.energyExpended).toBeUndefined();
});

test("parseHeartRateMeasurement decodes uint16 heart rate", () => {
  // Flags: 0x01 = uint16 HR format
  // HR: 200 bpm (uint16, little-endian)
  const bytes = [0x01, 200, 0x00];
  const dv = new DataView(new Uint8Array(bytes).buffer);
  const result = parseHeartRateMeasurement(dv);

  expect(result.heartRateBpm).toBe(200);
});

test("parseHeartRateMeasurement detects sensor contact", () => {
  // Flags: 0x06 = sensor contact supported (bit 1) + detected (bit 2)
  // HR: 72 bpm
  const bytes = [0x06, 72];
  const dv = new DataView(new Uint8Array(bytes).buffer);
  const result = parseHeartRateMeasurement(dv);

  expect(result.heartRateBpm).toBe(72);
  expect(result.sensorContactDetected).toBe(true);
});

test("parseHeartRateMeasurement handles no sensor contact", () => {
  // Flags: 0x04 = sensor contact supported (bit 1) + NOT detected (bit 2 = 0)
  // HR: 0 (no contact)
  const bytes = [0x04, 0];
  const dv = new DataView(new Uint8Array(bytes).buffer);
  const result = parseHeartRateMeasurement(dv);

  expect(result.heartRateBpm).toBe(0);
  expect(result.sensorContactDetected).toBe(false);
});

test("parseHeartRateMeasurement decodes energy expended", () => {
  // Flags: 0x08 = energy expended present (bit 3)
  // HR: 150 bpm (uint8)
  // Energy: 250 kJ (uint16, little-endian)
  const bytes = [0x08, 150, 250, 0x00];
  const dv = new DataView(new Uint8Array(bytes).buffer);
  const result = parseHeartRateMeasurement(dv);

  expect(result.heartRateBpm).toBe(150);
  expect(result.energyExpended).toBe(250);
});

test("parseHeartRateMeasurement handles RR intervals", () => {
  // Flags: 0x10 = RR intervals present (bit 4)
  // HR: 80 bpm
  // RR interval 1: 750ms (uint16, little-endian, 1/1024s units = 768)
  // RR interval 2: 780ms (uint16, little-endian, 1/1024s units = 799)
  const rrValue1 = Math.round((750 * 1024) / 1000); // 768
  const rrValue2 = Math.round((780 * 1024) / 1000); // 799

  const bytes = [
    0x10, // flags
    80, // HR
    rrValue1 & 0xff,
    (rrValue1 >> 8) & 0xff, // RR1
    rrValue2 & 0xff,
    (rrValue2 >> 8) & 0xff, // RR2
  ];
  const dv = new DataView(new Uint8Array(bytes).buffer);
  const result = parseHeartRateMeasurement(dv);

  expect(result.heartRateBpm).toBe(80);
  expect(result.rrIntervals).toBeDefined();
  expect(result.rrIntervals?.length).toBe(2);
  expect(result.rrIntervals?.[0]).toBeCloseTo(750, 0);
  expect(result.rrIntervals?.[1]).toBeCloseTo(780, 0);
});

test("parseHeartRateMeasurement handles all optional fields", () => {
  // Flags: 0x19 = uint16 HR (bit 0) + energy (bit 3) + RR intervals (bit 4)
  // HR: 180 bpm (uint16)
  // Energy: 500 kJ
  // RR: 600ms
  const hrValue = 180;
  const energyValue = 500;
  const rrValue = Math.round((600 * 1024) / 1000); // 614

  const bytes = [
    0x19,
    hrValue & 0xff,
    (hrValue >> 8) & 0xff,
    energyValue & 0xff,
    (energyValue >> 8) & 0xff,
    rrValue & 0xff,
    (rrValue >> 8) & 0xff,
  ];
  const dv = new DataView(new Uint8Array(bytes).buffer);
  const result = parseHeartRateMeasurement(dv);

  expect(result.heartRateBpm).toBe(180);
  expect(result.energyExpended).toBe(500);
  expect(result.rrIntervals?.length).toBe(1);
  expect(result.rrIntervals?.[0]).toBeCloseTo(600, 0);
});
