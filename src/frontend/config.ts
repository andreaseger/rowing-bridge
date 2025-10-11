/**
 * Configuration utilities for the rowing bridge frontend
 */

/**
 * Client-side ANT+ configuration store
 * Persisted to localStorage as `ant_client_config` with the following shape:
 * {
 *   deviceNumber: number,
 *   manufacturerId: number,
 *   productId: number,
 *   hwRevision: number,
 *   swMain: number,
 *   swSupplemental: number,
 *   networkKeyHex: string // 16 hex chars
 * }
 */

const STORAGE_KEY = "ant_client_config";

export type AntClientConfig = {
  deviceNumber: number;
  manufacturerId: number;
  productId: number;
  hwRevision: number;
  swMain: number;
  swSupplemental: number;
  networkKeyHex: string;
};

import { DEFAULT_CONFIG } from "../features/ant/constants";

export const DEFAULT_ANT_CLIENT_CONFIG: AntClientConfig = {
  deviceNumber: DEFAULT_CONFIG.DEVICE_NUMBER,
  manufacturerId: DEFAULT_CONFIG.MANUFACTURER_ID,
  productId: DEFAULT_CONFIG.PRODUCT_ID,
  hwRevision: DEFAULT_CONFIG.HW_REVISION,
  swMain: DEFAULT_CONFIG.SW_MAIN,
  swSupplemental: DEFAULT_CONFIG.SW_SUPPLEMENTAL,
  networkKeyHex: "0000000000000000",
};

/**
 * ANT+ configuration state (now includes network key)
 */
let antConfig: (AntClientConfig & { networkKey: Uint8Array }) | null = null;

/**
 * Loads ANT+ configuration from the backend API
 */
/**
 * Load ANT+ config from localStorage (cached in-memory while page is open)
 */
export async function loadAntConfig(): Promise<typeof antConfig> {
  if (antConfig) return antConfig;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: AntClientConfig = raw ? JSON.parse(raw) : DEFAULT_ANT_CLIENT_CONFIG;

    validateAntClientConfig(parsed);

    antConfig = {
      ...parsed,
      networkKey: hexStringToUint8Array(parsed.networkKeyHex),
    };

    return antConfig;
  } catch (error) {
    console.error("Failed to load ANT+ configuration from localStorage:", error);
    throw error;
  }
}

/**
 * Gets ANT+ configuration values (loads from API if not cached)
 */
export async function getAntConfig(): Promise<{
  deviceNumber: number;
  manufacturerId: number;
  productId: number;
  hwRevision: number;
  swMain: number;
  swSupplemental: number;
  networkKey: Uint8Array;
}> {
  if (!antConfig) {
    await loadAntConfig();
  }
  if (!antConfig) throw new Error("Failed to load ANT+ configuration");
  return antConfig;
}

/**
 * Converts hex string to Uint8Array
 */
export function hexStringToUint8Array(hexString: string): Uint8Array {
  const clean = hexString.replace(/[^0-9a-fA-F]/g, "");
  if (clean.length !== 16) {
    throw new Error(`Invalid network key length: expected 16 hex characters, got ${clean.length}`);
  }

  const keyArray = new Uint8Array(8);
  for (let i = 0; i < 8; i++) {
    const hex = clean.slice(i * 2, i * 2 + 2);
    keyArray[i] = parseInt(hex, 16);
  }

  return keyArray;
}

export function validateAntClientConfig(
  cfg: Partial<AntClientConfig>,
): asserts cfg is AntClientConfig {
  if (!cfg) throw new Error("Config is required");

  const isIntInRange = (v: unknown, min: number, max: number) =>
    Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

  if (!isIntInRange(cfg.deviceNumber, 1, 65535)) throw new Error("Invalid deviceNumber");
  if (!isIntInRange(cfg.manufacturerId, 0, 65535)) throw new Error("Invalid manufacturerId");
  if (!isIntInRange(cfg.productId, 0, 65535)) throw new Error("Invalid productId");
  if (!isIntInRange(cfg.hwRevision, 0, 255)) throw new Error("Invalid hwRevision");
  if (!isIntInRange(cfg.swMain, 0, 255)) throw new Error("Invalid swMain");
  if (!isIntInRange(cfg.swSupplemental, 0, 255)) throw new Error("Invalid swSupplemental");

  if (typeof cfg.networkKeyHex !== "string") throw new Error("networkKeyHex must be string");
  const clean = cfg.networkKeyHex.replace(/[^0-9a-fA-F]/g, "");
  if (clean.length !== 16) throw new Error("networkKeyHex must be 16 hex characters");
}

export function saveAntClientConfig(cfg: AntClientConfig): void {
  validateAntClientConfig(cfg);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  // Update cached in-memory version
  antConfig = { ...cfg, networkKey: hexStringToUint8Array(cfg.networkKeyHex) };
}

/**
 * Sets the ANT+ logger log level for the client-side app
 * @param level - Log level: "ERROR", "WARN", "INFO", "DEBUG"
 */
export function setAntLogLevel(level: "ERROR" | "WARN" | "INFO" | "DEBUG"): void {
  // Import the logger dynamically to avoid circular dependencies
  import("../features/ant/logger").then(({ AntLogger: antLogger }) => {
    antLogger.setLogLevel(level);
  });
}
