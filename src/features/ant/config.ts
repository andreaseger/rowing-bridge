/**
 * ANT+ Configuration Management
 * Loads configuration from environment variables with validation
 */

import { DEFAULT_CONFIG } from "./constants";
import { logger } from "./logger";
import type { AntConfig } from "./types";

/**
 * Parses a hex string to Uint8Array
 */
function parseHexKey(hexString: string): Uint8Array {
  if (!hexString) {
    throw new Error("ANT_NETWORK_KEY environment variable is required");
  }

  const cleanHex = hexString.replace(/[^0-9a-fA-F]/g, "");

  if (cleanHex.length !== 16) {
    throw new Error(`Invalid ANT+ network key: expected 16 hex characters, got ${cleanHex.length}`);
  }

  const keyArray = new Uint8Array(8);
  for (let i = 0; i < 8; i++) {
    const hex = cleanHex.slice(i * 2, i * 2 + 2);
    keyArray[i] = parseInt(hex, 16);
  }

  return keyArray;
}

/**
 * Validates device number range
 */
function validateDeviceNumber(value: number): number {
  if (!Number.isInteger(value) || value < 1 || value > 65535) {
    throw new Error(`Invalid device number: ${value}. Must be integer between 1 and 65535`);
  }
  return value;
}

/**
 * Validates manufacturer/product ID range
 */
function validateId(value: number, name: string): number {
  if (!Number.isInteger(value) || value < 0 || value > 65535) {
    throw new Error(`Invalid ${name}: ${value}. Must be integer between 0 and 65535`);
  }
  return value;
}

/**
 * Validates revision range
 */
function validateRevision(value: number, name: string): number {
  if (!Number.isInteger(value) || value < 0 || value > 255) {
    throw new Error(`Invalid ${name}: ${value}. Must be integer between 0 and 255`);
  }
  return value;
}

/**
 * Loads ANT+ configuration from environment variables
 */
export function loadAntConfig(): AntConfig {
  const log = logger.createComponentLogger("ConfigLoader");

  log.debug("Loading ANT+ configuration from environment variables", {
    operation: "loadAntConfig",
  });

  try {
    // Network key (required)
    const networkKeyHex = process.env.ANT_NETWORK_KEY;
    const parsedNetworkKey = parseHexKey(networkKeyHex ?? "");

    log.debug("Network key parsed successfully", {
      operation: "loadAntConfig",
      networkKeyLength: parsedNetworkKey.length,
    });

    // Helper to parse integer with fallback
    const parseIntWithFallback = (envValue: string | undefined, defaultValue: number): number => {
      if (!envValue) return defaultValue;
      const parsed = parseInt(envValue, 10);
      return Number.isNaN(parsed) ? defaultValue : parsed;
    };

    // Helper to validate lap distance
    const validateLapDistance = (value: string | undefined): number | false => {
      if (value === "false") {
        return false; // Disabled lap toggling
      }

      if (!value) return DEFAULT_CONFIG.LAP_DISTANCE_METERS;

      const parsed = parseInt(value, 10);
      if (Number.isNaN(parsed) || !Number.isInteger(parsed) || parsed < 1 || parsed > 10000) {
        throw new Error(
          `Invalid lap distance: ${value}. Must be integer between 1 and 10000 meters, or 'false' to disable`,
        );
      }
      return parsed;
    };

    // Parse and validate all configuration values
    const config: AntConfig = {
      networkKey: parsedNetworkKey,
      deviceNumber: validateDeviceNumber(
        parseIntWithFallback(process.env.ANT_DEVICE_NUMBER, DEFAULT_CONFIG.DEVICE_NUMBER),
      ),
      manufacturerId: validateId(
        parseIntWithFallback(process.env.ANT_MANUFACTURER_ID, DEFAULT_CONFIG.MANUFACTURER_ID),
        "manufacturer ID",
      ),
      productId: validateId(
        parseIntWithFallback(process.env.ANT_PRODUCT_ID, DEFAULT_CONFIG.PRODUCT_ID),
        "product ID",
      ),
      hwRevision: validateRevision(
        parseIntWithFallback(process.env.ANT_HW_REVISION, DEFAULT_CONFIG.HW_REVISION),
        "hardware revision",
      ),
      swMain: validateRevision(
        parseIntWithFallback(process.env.ANT_SW_MAIN, DEFAULT_CONFIG.SW_MAIN),
        "software main version",
      ),
      swSupplemental: validateRevision(
        parseIntWithFallback(process.env.ANT_SW_SUPPLEMENTAL, DEFAULT_CONFIG.SW_SUPPLEMENTAL),
        "software supplemental version",
      ),
      lapDistanceMeters: validateLapDistance(process.env.ANT_LAP_DISTANCE_METERS),
    };

    log.info("ANT+ configuration loaded successfully", {
      operation: "loadAntConfig",
      deviceNumber: config.deviceNumber,
      manufacturerId: config.manufacturerId,
      productId: config.productId,
      lapDistanceMeters: config.lapDistanceMeters,
    });

    return config;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown configuration error";
    const configError = new Error(`Failed to load ANT+ configuration: ${message}`);

    log.error(
      "ANT+ configuration loading failed",
      {
        operation: "loadAntConfig",
        errorMessage: message,
      },
      error instanceof Error ? error : configError,
    );

    throw configError;
  }
}

/**
 * Gets a summary of the current configuration (without sensitive data)
 */
export function getConfigSummary(config: AntConfig): Record<string, unknown> {
  return {
    deviceNumber: config.deviceNumber,
    manufacturerId: config.manufacturerId,
    productId: config.productId,
    hwRevision: config.hwRevision,
    swMain: config.swMain,
    swSupplemental: config.swSupplemental,
    lapDistanceMeters: config.lapDistanceMeters,
    networkKeyLength: config.networkKey.length,
  };
}
