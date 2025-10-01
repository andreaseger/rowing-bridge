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
    // ANT+ configuration - network key will be loaded dynamically
    antDeviceNumber: 12345,
    antManufacturerId: 118,
    antProductId: 1,
    antHwRevision: 1,
    antSwMain: 1,
    antSwSupplemental: 1,
    // Add other config options here as needed
  };
}

/**
 * Loads ANT+ network key from the backend API
 */
export async function loadAntNetworkKey(): Promise<Uint8Array> {
  try {
    const response = await fetch("/api/ant/network-key");
    if (!response.ok) {
      throw new Error(`Failed to load network key: ${response.status}`);
    }
    const data = await response.json();
    return hexStringToUint8Array(data.networkKey);
  } catch (error) {
    console.error("Failed to load ANT+ network key:", error);
    throw error;
  }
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
  import("../backend/ant/logger").then(({ AntLogger }) => {
    AntLogger.setLogLevel(level);
  });
}
