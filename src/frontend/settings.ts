/**
 * User settings persisted in localStorage (latest values are restored on the
 * next visit). ANT+ device settings live separately in ./config.ts.
 */

export type RowerMode = "smartrow" | "ftms";

export type Targets = {
  spm: { enabled: boolean; min: number; max: number };
  /** target pace in seconds per 500 m */
  pace: { enabled: boolean; seconds: number };
};

export type AppSettings = {
  mode: RowerMode;
  lapDistanceMeters: number;
  recordingEnabled: boolean;
  targets: Targets;
};

export const LAP_DISTANCES = [250, 500, 1000, 2000, 5000] as const;

export const SPM_LIMITS = { min: 10, max: 50 } as const;
export const PACE_LIMITS = { min: 60, max: 300 } as const;

export const DEFAULT_SETTINGS: AppSettings = {
  mode: "smartrow",
  lapDistanceMeters: 500,
  recordingEnabled: false,
  targets: {
    spm: { enabled: true, min: 20, max: 24 },
    pace: { enabled: true, seconds: 135 },
  },
};

const STORAGE_KEY = "rowing_bridge_settings";

function clampInt(v: unknown, min: number, max: number, fallback: number): number {
  // only numbers and numeric strings: Number(null / "" / true) would be 0 / 0 / 1
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/** Coerce anything (e.g. an older or hand-edited stored value) into valid settings */
export function sanitizeSettings(raw: unknown): AppSettings {
  const d = DEFAULT_SETTINGS;
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<AppSettings>;
  const t = (r.targets && typeof r.targets === "object" ? r.targets : {}) as Partial<Targets>;
  const spm = (t.spm ?? {}) as Partial<Targets["spm"]>;
  const pace = (t.pace ?? {}) as Partial<Targets["pace"]>;

  let min = clampInt(spm.min, SPM_LIMITS.min, SPM_LIMITS.max, d.targets.spm.min);
  let max = clampInt(spm.max, SPM_LIMITS.min, SPM_LIMITS.max, d.targets.spm.max);
  if (min > max) [min, max] = [max, min];

  return {
    mode: r.mode === "ftms" || r.mode === "smartrow" ? r.mode : d.mode,
    lapDistanceMeters: (LAP_DISTANCES as readonly number[]).includes(Number(r.lapDistanceMeters))
      ? Number(r.lapDistanceMeters)
      : d.lapDistanceMeters,
    recordingEnabled:
      typeof r.recordingEnabled === "boolean" ? r.recordingEnabled : d.recordingEnabled,
    targets: {
      spm: {
        enabled: typeof spm.enabled === "boolean" ? spm.enabled : d.targets.spm.enabled,
        min,
        max,
      },
      pace: {
        enabled: typeof pace.enabled === "boolean" ? pace.enabled : d.targets.pace.enabled,
        seconds: clampInt(pace.seconds, PACE_LIMITS.min, PACE_LIMITS.max, d.targets.pace.seconds),
      },
    },
  };
}

export function loadSettings(storage: Storage | undefined = globalThis.localStorage): AppSettings {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    return sanitizeSettings(raw ? JSON.parse(raw) : null);
  } catch {
    return sanitizeSettings(null);
  }
}

export function saveSettings(
  settings: AppSettings,
  storage: Storage | undefined = globalThis.localStorage,
): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(sanitizeSettings(settings)));
  } catch {
    // storage full / disabled: settings just won't persist
  }
}

export type ZoneClass = "low" | "in" | "high" | "none";

/** Classify a stroke rate against the target range */
export function classifySpm(spm: number, targets: Targets): ZoneClass {
  if (!targets.spm.enabled || !(spm > 0)) return "none";
  if (spm < targets.spm.min) return "low";
  if (spm > targets.spm.max) return "high";
  return "in";
}
