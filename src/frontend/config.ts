/**
 * Configuration utilities for the rowing bridge frontend
 */

/**
 * Generates the WebSocket URL based on the current page location
 * This allows the app to work in any deployment environment without hardcoding URLs
 */
export function getWebSocketUrl(path: string = "/ws"): string {
  if (typeof window === "undefined") {
    // Server-side rendering fallback (shouldn't happen in our case)
    return "ws://localhost:3000/ws";
  }

  const location = window.location;
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  const host = location.host; // includes port if present

  return `${protocol}//${host}${path}`;
}

/**
 * Frontend configuration constants
 * These can be modified at build time if needed for different deployments
 */
export function getConfig() {
  return {
    wsPath: "/ws",
    // Add other config options here as needed
  };
}

/**
 * ANT+ configuration state (now includes network key)
 */
let antConfig: {
  deviceNumber: number;
  manufacturerId: number;
  productId: number;
  hwRevision: number;
  swMain: number;
  swSupplemental: number;
  networkKey: Uint8Array;
  lapDistanceMeters: number;
} | null = null;

/**
 * Loads ANT+ configuration from the backend API
 */
export async function loadAntConfig(): Promise<typeof antConfig> {
  if (antConfig) {
    return antConfig; // Return cached config
  }

  try {
    const response = await fetch("/api/ant/config");
    if (!response.ok) {
      throw new Error(`Failed to load ANT+ config: ${response.status}`);
    }
    const data = await response.json();
    data.networkKey = hexStringToUint8Array(data.networkKey);
    antConfig = data;
    return antConfig;
  } catch (error) {
    console.error("Failed to load ANT+ configuration:", error);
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
  lapDistanceMeters: number;
}> {
  if (!antConfig) {
    await loadAntConfig();
  }
  if (!antConfig) {
    throw new Error("Failed to load ANT+ configuration");
  }
  return antConfig;
}

/**
 * Converts hex string to Uint8Array
 */
function hexStringToUint8Array(hexString: string): Uint8Array {
  if (hexString.length !== 16) {
    throw new Error(
      `Invalid network key length: expected 16 hex characters, got ${hexString.length}`,
    );
  }

  const keyArray = new Uint8Array(8);
  for (let i = 0; i < 8; i++) {
    const hex = hexString.slice(i * 2, i * 2 + 2);
    keyArray[i] = parseInt(hex, 16);
  }

  return keyArray;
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
