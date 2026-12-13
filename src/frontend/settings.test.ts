import { describe, expect, test } from "bun:test";

import {
  classifySpm,
  DEFAULT_SETTINGS,
  loadSettings,
  sanitizeSettings,
  saveSettings,
} from "./settings";

function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, String(v)),
  };
}

describe("settings", () => {
  test("defaults: 20-24 spm, 2:15 pace, both enabled", () => {
    const s = loadSettings(memoryStorage());
    expect(s).toEqual(DEFAULT_SETTINGS);
    expect(s.targets.spm).toEqual({ enabled: true, min: 20, max: 24 });
    expect(s.targets.pace).toEqual({ enabled: true, seconds: 135 });
  });

  test("round-trips through storage", () => {
    const storage = memoryStorage();
    const next = {
      ...DEFAULT_SETTINGS,
      mode: "ftms" as const,
      lapDistanceMeters: 1000,
      recordingEnabled: true,
      targets: { spm: { enabled: false, min: 18, max: 22 }, pace: { enabled: true, seconds: 128 } },
    };
    saveSettings(next, storage);
    expect(loadSettings(storage)).toEqual(next);
  });

  test("sanitizes invalid values", () => {
    const s = sanitizeSettings({
      mode: "bogus",
      lapDistanceMeters: 123,
      recordingEnabled: "yes",
      targets: { spm: { enabled: true, min: 40, max: 12 }, pace: { seconds: 9999 } },
    });
    expect(s.mode).toBe("smartrow");
    expect(s.lapDistanceMeters).toBe(500);
    expect(s.recordingEnabled).toBe(false);
    expect(s.targets.spm).toEqual({ enabled: true, min: 12, max: 40 });
    expect(s.targets.pace.seconds).toBe(300);
  });

  test("missing or non-numeric targets fall back to the defaults, not the limits", () => {
    const s = sanitizeSettings({
      targets: { spm: { min: null, max: "" }, pace: { enabled: false, seconds: true } },
    });
    expect(s.targets.spm).toEqual(DEFAULT_SETTINGS.targets.spm);
    expect(s.targets.pace).toEqual({ enabled: false, seconds: 135 });
    // numeric strings (hand-edited storage) are still accepted
    expect(sanitizeSettings({ targets: { pace: { seconds: "128" } } }).targets.pace.seconds).toBe(
      128,
    );
  });

  test("broken JSON falls back to defaults", () => {
    const storage = memoryStorage();
    storage.setItem("rowing_bridge_settings", "{nope");
    expect(loadSettings(storage)).toEqual(DEFAULT_SETTINGS);
  });

  test("classifySpm", () => {
    const t = DEFAULT_SETTINGS.targets;
    expect(classifySpm(18, t)).toBe("low");
    expect(classifySpm(20, t)).toBe("in");
    expect(classifySpm(24, t)).toBe("in");
    expect(classifySpm(25, t)).toBe("high");
    expect(classifySpm(0, t)).toBe("none");
    expect(classifySpm(22, { ...t, spm: { ...t.spm, enabled: false } })).toBe("none");
  });
});
