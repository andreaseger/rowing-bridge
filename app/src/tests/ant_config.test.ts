import { test, expect, beforeEach, afterEach } from "bun:test";

import { loadAntConfig, getConfigSummary } from "../backend/ant/config.js";

// Store original environment
const originalEnv = { ...process.env };

beforeEach(() => {
  // Clear relevant environment variables
  delete process.env.ANT_NETWORK_KEY;
  delete process.env.ANT_DEVICE_NUMBER;
  delete process.env.ANT_MANUFACTURER_ID;
  delete process.env.ANT_PRODUCT_ID;
  delete process.env.ANT_HW_REVISION;
  delete process.env.ANT_SW_MAIN;
  delete process.env.ANT_SW_SUPPLEMENTAL;
});

afterEach(() => {
  // Restore original environment
  process.env = { ...originalEnv };
});

test("loadAntConfig with minimal valid configuration", () => {
  process.env.ANT_NETWORK_KEY = "***REMOVED***";

  const config = loadAntConfig();

  expect(config.networkKey).toEqual(
    new Uint8Array([0xb9, 0xa5, 0x21, 0xfb, 0xbd, 0x72, 0xc3, 0x45]),
  );
  expect(config.deviceNumber).toBe(13555); // Default
  expect(config.manufacturerId).toBe(1); // Default
  expect(config.productId).toBe(1); // Default
  expect(config.hwRevision).toBe(1); // Default
  expect(config.swMain).toBe(1); // Default
  expect(config.swSupplemental).toBe(0); // Default
});

test("loadAntConfig with complete configuration", () => {
  process.env.ANT_NETWORK_KEY = "1234567890ABCDEF";
  process.env.ANT_DEVICE_NUMBER = "12345";
  process.env.ANT_MANUFACTURER_ID = "118";
  process.env.ANT_PRODUCT_ID = "5";
  process.env.ANT_HW_REVISION = "2";
  process.env.ANT_SW_MAIN = "3";
  process.env.ANT_SW_SUPPLEMENTAL = "1";

  const config = loadAntConfig();

  expect(config.networkKey).toEqual(
    new Uint8Array([0x12, 0x34, 0x56, 0x78, 0x90, 0xab, 0xcd, 0xef]),
  );
  expect(config.deviceNumber).toBe(12345);
  expect(config.manufacturerId).toBe(118);
  expect(config.productId).toBe(5);
  expect(config.hwRevision).toBe(2);
  expect(config.swMain).toBe(3);
  expect(config.swSupplemental).toBe(1);
});

test("loadAntConfig throws error when network key is missing", () => {
  expect(() => loadAntConfig()).toThrow("ANT_NETWORK_KEY environment variable is required");
});

test("loadAntConfig validates network key format", () => {
  // Too short
  process.env.ANT_NETWORK_KEY = "1234567890ABCD";
  expect(() => loadAntConfig()).toThrow(
    "Invalid ANT+ network key: expected 16 hex characters, got 14",
  );

  // Too long
  process.env.ANT_NETWORK_KEY = "1234567890ABCDEF12";
  expect(() => loadAntConfig()).toThrow(
    "Invalid ANT+ network key: expected 16 hex characters, got 18",
  );

  // Invalid characters
  process.env.ANT_NETWORK_KEY = "1234567890ABCDXZ";
  expect(() => loadAntConfig()).toThrow(
    "Invalid ANT+ network key: expected 16 hex characters, got 14",
  );

  // With spaces and punctuation (should be cleaned)
  process.env.ANT_NETWORK_KEY = "12:34:56:78:90:AB:CD:EF";
  const config = loadAntConfig();
  expect(config.networkKey).toEqual(
    new Uint8Array([0x12, 0x34, 0x56, 0x78, 0x90, 0xab, 0xcd, 0xef]),
  );
});

test("loadAntConfig validates device number range", () => {
  process.env.ANT_NETWORK_KEY = "1234567890ABCDEF";

  // Invalid: too low
  process.env.ANT_DEVICE_NUMBER = "0";
  expect(() => loadAntConfig()).toThrow(
    "Invalid device number: 0. Must be integer between 1 and 65535",
  );

  // Invalid: too high
  process.env.ANT_DEVICE_NUMBER = "65536";
  expect(() => loadAntConfig()).toThrow(
    "Invalid device number: 65536. Must be integer between 1 and 65535",
  );

  // Invalid: not integer - parseInt will convert 123.45 to 123, which is valid
  process.env.ANT_DEVICE_NUMBER = "123.45";
  let config = loadAntConfig();
  expect(config.deviceNumber).toBe(123);

  // Valid boundary values
  process.env.ANT_DEVICE_NUMBER = "1";
  config = loadAntConfig();
  expect(config.deviceNumber).toBe(1);

  process.env.ANT_DEVICE_NUMBER = "65535";
  config = loadAntConfig();
  expect(config.deviceNumber).toBe(65535);
});

test("loadAntConfig validates manufacturer and product IDs", () => {
  process.env.ANT_NETWORK_KEY = "1234567890ABCDEF";

  // Invalid manufacturer ID
  process.env.ANT_MANUFACTURER_ID = "-1";
  expect(() => loadAntConfig()).toThrow(
    "Invalid manufacturer ID: -1. Must be integer between 0 and 65535",
  );

  process.env.ANT_MANUFACTURER_ID = "65536";
  expect(() => loadAntConfig()).toThrow(
    "Invalid manufacturer ID: 65536. Must be integer between 0 and 65535",
  );

  // Invalid product ID
  process.env.ANT_MANUFACTURER_ID = "1";
  process.env.ANT_PRODUCT_ID = "-1";
  expect(() => loadAntConfig()).toThrow(
    "Invalid product ID: -1. Must be integer between 0 and 65535",
  );

  process.env.ANT_PRODUCT_ID = "65536";
  expect(() => loadAntConfig()).toThrow(
    "Invalid product ID: 65536. Must be integer between 0 and 65535",
  );
});

test("loadAntConfig validates revision ranges", () => {
  process.env.ANT_NETWORK_KEY = "1234567890ABCDEF";

  // Invalid HW revision
  process.env.ANT_HW_REVISION = "-1";
  expect(() => loadAntConfig()).toThrow(
    "Invalid hardware revision: -1. Must be integer between 0 and 255",
  );

  process.env.ANT_HW_REVISION = "256";
  expect(() => loadAntConfig()).toThrow(
    "Invalid hardware revision: 256. Must be integer between 0 and 255",
  );

  // Invalid SW main
  process.env.ANT_HW_REVISION = "1";
  process.env.ANT_SW_MAIN = "-1";
  expect(() => loadAntConfig()).toThrow(
    "Invalid software main version: -1. Must be integer between 0 and 255",
  );

  process.env.ANT_SW_MAIN = "256";
  expect(() => loadAntConfig()).toThrow(
    "Invalid software main version: 256. Must be integer between 0 and 255",
  );

  // Invalid SW supplemental
  process.env.ANT_SW_MAIN = "1";
  process.env.ANT_SW_SUPPLEMENTAL = "-1";
  expect(() => loadAntConfig()).toThrow(
    "Invalid software supplemental version: -1. Must be integer between 0 and 255",
  );

  process.env.ANT_SW_SUPPLEMENTAL = "256";
  expect(() => loadAntConfig()).toThrow(
    "Invalid software supplemental version: 256. Must be integer between 0 and 255",
  );
});

test("getConfigSummary excludes sensitive data", () => {
  process.env.ANT_NETWORK_KEY = "1234567890ABCDEF";
  process.env.ANT_DEVICE_NUMBER = "12345";
  process.env.ANT_MANUFACTURER_ID = "118";

  const config = loadAntConfig();
  const summary = getConfigSummary(config);

  expect(summary).toEqual({
    deviceNumber: 12345,
    manufacturerId: 118,
    productId: 1,
    hwRevision: 1,
    swMain: 1,
    swSupplemental: 0,
    networkKeyLength: 8,
  });

  // Ensure network key itself is not included
  expect(summary).not.toHaveProperty("networkKey");
});

test("loadAntConfig handles non-string environment values", () => {
  process.env.ANT_NETWORK_KEY = "1234567890ABCDEF";

  // Non-numeric values should default
  process.env.ANT_DEVICE_NUMBER = "not-a-number";
  // parseInt("not-a-number") returns NaN, which should trigger fallback to default
  const config = loadAntConfig();
  expect(config.deviceNumber).toBe(13555); // Should use default due to NaN conversion
});

test("Network key parsing handles different case", () => {
  process.env.ANT_NETWORK_KEY = "abcdef1234567890";
  const config = loadAntConfig();
  expect(config.networkKey).toEqual(
    new Uint8Array([0xab, 0xcd, 0xef, 0x12, 0x34, 0x56, 0x78, 0x90]),
  );

  process.env.ANT_NETWORK_KEY = "ABCDEF1234567890";
  const config2 = loadAntConfig();
  expect(config2.networkKey).toEqual(
    new Uint8Array([0xab, 0xcd, 0xef, 0x12, 0x34, 0x56, 0x78, 0x90]),
  );
});

test("Error messages include context", () => {
  try {
    loadAntConfig();
  } catch (error) {
    expect((error as Error).message).toContain("Failed to load ANT+ configuration:");
    expect((error as Error).message).toContain("ANT_NETWORK_KEY environment variable is required");
  }

  process.env.ANT_NETWORK_KEY = "invalid";
  try {
    loadAntConfig();
  } catch (error) {
    expect((error as Error).message).toContain("Failed to load ANT+ configuration:");
    expect((error as Error).message).toContain("Invalid ANT+ network key:");
  }
});
