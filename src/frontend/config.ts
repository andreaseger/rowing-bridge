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
    // ANT+ configuration
    antDeviceNumber: 12345,
    antManufacturerId: 255,
    antProductId: 1,
    antHwRevision: 1,
    antSwMain: 1,
    antSwSupplemental: 1,
    antNetworkKey: new Uint8Array([0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]),
    // Add other config options here as needed
  };
}
