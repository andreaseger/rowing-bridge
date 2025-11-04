import { describe, expect, it, beforeEach, afterEach, mock } from "bun:test";

import {
  hexStringToUint8Array,
  saveAntClientConfig,
  loadAntConfig,
  DEFAULT_ANT_CLIENT_CONFIG,
  resetAntConfigCacheForTesting,
} from "./config";

describe("frontend config helpers", () => {
  beforeEach(() => {
    // clear localStorage between tests
    window.localStorage.clear();
    // Reset the cached antConfig
    resetAntConfigCacheForTesting();
  });

  afterEach(() => {
    // Restore global fetch if it was mocked
    if ((globalThis.fetch as any).mockRestore) {
      (globalThis.fetch as any).mockRestore();
    }
    // Clean up mocks
    resetAntConfigCacheForTesting();
  });

  it("parses valid hex string to Uint8Array", () => {
    const key = "0123456789abcdef";
    const arr = hexStringToUint8Array(key);
    expect(arr.length).toBe(8);
    expect(
      Array.from(arr)
        .map((b) => b.toString(16).padStart(2, "0"))
        .join(""),
    ).toBe(key);
  });

  it("throws on invalid hex length", () => {
    expect(() => hexStringToUint8Array("abcd")).toThrow();
  });

  it("saves and loads config from localStorage", async () => {
    const cfg = {
      ...DEFAULT_ANT_CLIENT_CONFIG,
      deviceNumber: 12345,
      networkKeyHex: "0011223344556677",
    };
    saveAntClientConfig(cfg);

    const loaded = await loadAntConfig();
    expect(loaded).toBeTruthy();
    expect(loaded!.deviceNumber).toBe(12345);
    expect(Array.from(loaded!.networkKey).length).toBe(8);
  });

  it("uses localStorage key in precedence over secret.json", async () => {
    // Setup: localStorage has custom key, secret.json would have different key
    const localStorageKey = "0011223344556677";
    saveAntClientConfig({
      ...DEFAULT_ANT_CLIENT_CONFIG,
      networkKeyHex: localStorageKey,
    });

    // Mock fetch - should not be called
    let fetchWasCalled = false;
    const mockFetch = mock(async () => {
      fetchWasCalled = true;
      return {
        ok: true,
        json: async () => ({
          // eslint-disable-next-line @typescript-eslint/naming-convention
          "ant-network-key": "aabbccddeeff0011",
        }),
      };
    });
    (globalThis as any).fetch = mockFetch;

    const loaded = await loadAntConfig();
    expect(loaded!.networkKey).toBeTruthy();

    // Verify localStorage key was used, not the one from secret.json
    const loadedKeyHex = Array.from(loaded!.networkKey)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    expect(loadedKeyHex).toBe(localStorageKey);

    // Fetch should not have been called at all since we have a custom key
    expect(fetchWasCalled).toBe(false);
  });

  it("fails silently when secret.json is not found", async () => {
    // Mock fetch to return 404
    const mockFetch = mock(async () => {
      return {
        ok: false,
        status: 404,
      };
    });
    (globalThis as any).fetch = mockFetch;

    const loaded = await loadAntConfig();
    expect(loaded).toBeTruthy();
    // Should use default key
    expect(loaded!.networkKeyHex).toBe(DEFAULT_ANT_CLIENT_CONFIG.networkKeyHex);
  });

  it("fails silently when secret.json has invalid structure", async () => {
    // Mock fetch to return invalid structure (missing key)
    const mockFetch = mock(async () => {
      return {
        ok: true,
        json: async () => ({
          // eslint-disable-next-line @typescript-eslint/naming-convention
          "wrong-key": "0011223344556677",
        }),
      };
    });
    (globalThis as any).fetch = mockFetch;

    const loaded = await loadAntConfig();
    expect(loaded).toBeTruthy();
    // Should use default key
    expect(loaded!.networkKeyHex).toBe(DEFAULT_ANT_CLIENT_CONFIG.networkKeyHex);
  });

  it("fails silently when secret.json network key is invalid format", async () => {
    // Mock fetch to return key with invalid format (too short)
    const mockFetch = mock(async () => {
      return {
        ok: true,
        json: async () => ({
          // eslint-disable-next-line @typescript-eslint/naming-convention
          "ant-network-key": "abcd",
        }),
      };
    });
    (globalThis as any).fetch = mockFetch;

    const loaded = await loadAntConfig();
    expect(loaded).toBeTruthy();
    // Should use default key
    expect(loaded!.networkKeyHex).toBe(DEFAULT_ANT_CLIENT_CONFIG.networkKeyHex);
  });

  it("fails silently when secret.json parsing fails", async () => {
    // Mock fetch to return invalid JSON
    const mockFetch = mock(async () => {
      return {
        ok: true,
        json: async () => {
          throw new Error("Invalid JSON");
        },
      };
    });
    (globalThis as any).fetch = mockFetch;

    const loaded = await loadAntConfig();
    expect(loaded).toBeTruthy();
    // Should use default key
    expect(loaded!.networkKeyHex).toBe(DEFAULT_ANT_CLIENT_CONFIG.networkKeyHex);
  });

  it("loads key from secret.json when localStorage is empty", async () => {
    const secretKey = "aabbccddeeff0011";
    const mockFetch = mock(async () => {
      return {
        ok: true,
        json: async () => ({
          // eslint-disable-next-line @typescript-eslint/naming-convention
          "ant-network-key": secretKey,
        }),
      };
    });
    (globalThis as any).fetch = mockFetch;

    const loaded = await loadAntConfig();
    expect(loaded).toBeTruthy();

    // Verify the key from secret.json was used
    const loadedKeyHex = Array.from(loaded!.networkKey)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    expect(loadedKeyHex).toBe(secretKey);
  });
});
