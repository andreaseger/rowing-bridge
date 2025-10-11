import { describe, expect, it, beforeEach } from "bun:test";

import {
  hexStringToUint8Array,
  saveAntClientConfig,
  loadAntConfig,
  DEFAULT_ANT_CLIENT_CONFIG,
} from "./config";

describe("frontend config helpers", () => {
  beforeEach(() => {
    // clear localStorage between tests
    window.localStorage.clear();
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
});
