import { FRAMES, FRAME_SPECS, type IndexRange } from "./frames";

export interface ForceCurveSample {
  /** Force value (0-19 scale, needs calibration to actual force units) */
  force: number;
  /** Sample position within stroke (0-14, where 0=catch, 14=finish) */
  position: number;
}

export interface ForceCurveStroke {
  /** Distance when stroke occurred (meters) */
  distance: number;
  /** Array of force samples for this stroke */
  samples: ForceCurveSample[];
  /** Whether this is a complete stroke (has all x/y/z frames) */
  isComplete: boolean;
  /** Timestamp of first frame in sequence */
  timestamp?: number;
}

export type SmartRowValues = {
  stroke_rate: number;
  total_strokes: number;
  total_distance_m: number;
  pace_inst: number;
  speed: number;
  watts: number;
  watts_avg: number;
  total_kcal: number;
  pace_avg: number;
  work: number;
  stroke_length: number;
  force: number;
  elapsedtime: number;
  // Force curve data
  current_force_curve?: ForceCurveStroke;
  latest_force_curves: ForceCurveStroke[];
};

export const INITIAL_VALUES: SmartRowValues = {
  stroke_rate: 0,
  total_strokes: 0,
  total_distance_m: 0,
  pace_inst: 0,
  speed: 0,
  watts: 0,
  watts_avg: 0,
  total_kcal: 0,
  pace_avg: 0,
  work: 0,
  stroke_length: 0,
  force: 0,
  elapsedtime: 0,
  latest_force_curves: [],
};

function sanitizeEvent(raw: string): string {
  if (!raw) return raw;
  // Remove trailing checksum patterns like " WF0" or " AB" (space + letters/digits)
  const stripped = raw.replace(/\s+[A-Z]?[0-9A-F]{2}$/i, "");
  return stripped.replace(/ /g, "0");
}

function readInt(event: string, range: IndexRange, fallback: number = 0): number {
  const v = parseInt(event.slice(range[0], range[1]));
  return Number.isFinite(v) ? v : fallback;
}

export function parseEnergyKcalMessage(
  event: string,
  current: SmartRowValues,
  _halted: boolean,
): Partial<SmartRowValues> {
  return {
    total_distance_m:
      readInt(event, FRAME_SPECS.a.distance, current.total_distance_m) || current.total_distance_m,
    total_kcal: readInt(event, FRAME_SPECS.a.kcal, current.total_kcal) || current.total_kcal,
  };
}

export function parseWorkStrokeLengthMessage(
  event: string,
  current: SmartRowValues,
  _halted: boolean,
): Partial<SmartRowValues> {
  return {
    total_distance_m:
      readInt(event, FRAME_SPECS.b.distance, current.total_distance_m) || current.total_distance_m,
    work: (readInt(event, FRAME_SPECS.b.work, 0) || 0) / 10.0,
    stroke_length:
      readInt(event, FRAME_SPECS.b.stroke_length, current.stroke_length) || current.stroke_length,
  };
}

export function parsePowerMessage(
  event: string,
  current: SmartRowValues,
  halted: boolean,
): Partial<SmartRowValues> {
  return {
    total_distance_m:
      readInt(event, FRAME_SPECS.c.distance, current.total_distance_m) || current.total_distance_m,
    watts: halted ? 0 : readInt(event, FRAME_SPECS.c.watts, current.watts) || current.watts,
    watts_avg: (readInt(event, FRAME_SPECS.c.watts_avg, 0) || 0) / 10.0,
  };
}

export function parseStrokeRateStrokeCountMessage(
  event: string,
  current: SmartRowValues,
  halted: boolean,
): Partial<SmartRowValues> {
  return {
    total_distance_m:
      readInt(event, FRAME_SPECS.d.distance, current.total_distance_m) || current.total_distance_m,
    stroke_rate: halted ? 0 : readInt(event, FRAME_SPECS.d.stroke_rate, 0) || 0,
    total_strokes:
      readInt(event, FRAME_SPECS.d.total_strokes, current.total_strokes) || current.total_strokes,
  };
}

export function parsePaceMessage(
  event: string,
  current: SmartRowValues,
  halted: boolean,
): Partial<SmartRowValues> {
  const paceInst =
    (readInt(event, FRAME_SPECS.e.pace_min, 0) || 0) * 60 +
    (readInt(event, FRAME_SPECS.e.pace_sec, 0) || 0);
  const paceAvg =
    (readInt(event, FRAME_SPECS.e.avg_min, 0) || 0) * 60 +
    (readInt(event, FRAME_SPECS.e.avg_sec, 0) || 0);
  return {
    total_distance_m:
      readInt(event, FRAME_SPECS.e.distance, current.total_distance_m) || current.total_distance_m,
    pace_inst: halted ? 0 : paceInst,
    speed: halted ? 0 : paceInst !== 0 ? Math.floor((500 * 100) / paceInst) : 0,
    pace_avg: paceAvg,
  };
}

export function parseForceMessage(
  event: string,
  current: SmartRowValues,
  _halted: boolean,
): Partial<SmartRowValues> {
  return {
    total_distance_m:
      readInt(event, FRAME_SPECS.f.distance, current.total_distance_m) || current.total_distance_m,
    // force present only for non-V3
    force: readInt(event, FRAME_SPECS.f.force, current.force) || current.force,
  };
}

/**
 * Convert ASCII character to force value (0-43)
 * Characters: ! " # $ % & ' ( ) * + , - . / 0 1 2 3 4 5 6 7 8 9 : ; < = > ? @ A B C D E F G H I J K L
 * ASCII:      33-76
 * TODO: Unclear what the max for this is. We are seeing 76 in the data.
 */
const FORCE_VALUE_SPEC = {
  min: 33,
  max: 76,
  offset: 33,
};
function charToForceValue(char: string): number {
  const ascii = char.charCodeAt(0);
  if (ascii >= FORCE_VALUE_SPEC.min && ascii <= FORCE_VALUE_SPEC.max) {
    return ascii - FORCE_VALUE_SPEC.offset; // Maps ! to 0, " to 1, ..., L to 43
  } else {
    console.warn(`Outside discovered range: ${char} (${ascii})`);
    return 0; // Default to 0 for invalid characters
  }
}

/**
 * Parse force curve data from x/y/z frame sequence
 */
export function parseForceCurveSequence(
  xFrame: string,
  yFrame: string,
  zFrame: string,
  timestamp?: number,
): ForceCurveStroke {
  const samples: ForceCurveSample[] = [];

  // Extract distance from any frame (they should match)
  const distance = parseInt(xFrame.slice(1, 6), 10);

  // Parse X frame (positions 0-6: catch/early drive)
  const xData = xFrame.slice(7, -2); // Skip distance, initial !, and checksum
  for (let i = 0; i < xData.length; i++) {
    const char = xData[i];
    if (char) {
      samples.push({
        force: charToForceValue(char),
        position: i,
      });
    }
  }

  // Parse Y frame (positions 7-14: drive/finish)
  const yData = yFrame.slice(6, -2); // Skip distance and checksum
  for (let i = 0; i < yData.length; i++) {
    const char = yData[i];
    if (char) {
      samples.push({
        force: charToForceValue(char),
        position: 7 + i,
      });
    }
  }

  // Z frame is typically padding, but check for non-! characters
  const zData = zFrame.slice(6, -2);
  for (let i = 0; i < zData.length; i++) {
    const char = zData[i];
    if (char && char !== "!") {
      samples.push({
        force: charToForceValue(char),
        position: 15 + i,
      });
    }
  }

  const isComplete = !!(xFrame && yFrame && zFrame);

  return {
    distance,
    samples,
    isComplete: isComplete,
    timestamp,
  };
}

/**
 * Force curve state manager for tracking x/y/z sequences
 */
class ForceCurveState {
  private currentSequence: {
    xFrame?: string;
    yFrame?: string;
    zFrame?: string;
    timestamp?: number;
  } = {};

  processFrame(frame: string, timestamp?: number): ForceCurveStroke | null {
    const frameType = frame[0];

    switch (frameType) {
      case FRAMES.FIRST_PART_FORCE_CURVE_MESSAGE:
        // Start new sequence
        this.currentSequence = {
          xFrame: frame,
          timestamp,
        };
        return null;

      case FRAMES.SECOND_PART_FORCE_CURVE_MESSAGE:
        if (this.currentSequence.xFrame) {
          this.currentSequence.yFrame = frame;
        }
        return null;

      case FRAMES.THIRD_PART_FORCE_CURVE_MESSAGE:
        if (this.currentSequence.xFrame && this.currentSequence.yFrame) {
          this.currentSequence.zFrame = frame;

          // Parse complete sequence
          const stroke = parseForceCurveSequence(
            this.currentSequence.xFrame,
            this.currentSequence.yFrame,
            this.currentSequence.zFrame,
            this.currentSequence.timestamp,
          );

          this.currentSequence = {};
          return stroke;
        }
        return null;
    }

    return null;
  }
}

// Global force curve state (in real implementation, this should be per-client)
const forceCurveState = new ForceCurveState();

export function parseSmartRowEvent(
  rawEvent: string,
  current: SmartRowValues,
  options?: { halted?: boolean; startMs?: number; nowMs?: number },
): SmartRowValues {
  const event = sanitizeEvent(rawEvent);
  if (!event || event.length < 1) return current;
  const type = event[0];
  const halted = options?.halted === true;
  const timestamp = options?.nowMs;

  // Handle force curve frames
  if (
    type === FRAMES.FIRST_PART_FORCE_CURVE_MESSAGE ||
    type === FRAMES.SECOND_PART_FORCE_CURVE_MESSAGE ||
    type === FRAMES.THIRD_PART_FORCE_CURVE_MESSAGE
  ) {
    const completedStroke = forceCurveState.processFrame(event, timestamp);
    if (completedStroke) {
      // Add completed stroke to latest force curves (keep last 10)
      const updatedCurves = [...current.latest_force_curves, completedStroke].slice(-10);
      return {
        ...current,
        current_force_curve: completedStroke,
        latest_force_curves: updatedCurves,
      };
    }
    return current; // No complete stroke yet
  }

  const updates = (() => {
    switch (type) {
      case FRAMES.ENERGY_KCAL_MESSAGE:
        return parseEnergyKcalMessage(event, current, halted);
      case FRAMES.WORK_STROKE_LENGTH_MESSAGE:
        return parseWorkStrokeLengthMessage(event, current, halted);
      case FRAMES.POWER_MESSAGE:
        return parsePowerMessage(event, current, halted);
      case FRAMES.STROKE_RATE_STROKE_COUNT_MESSAGE:
        return parseStrokeRateStrokeCountMessage(event, current, halted);
      case FRAMES.PACE_MESSAGE:
        return parsePaceMessage(event, current, halted);
      case FRAMES.FORCE_MESSAGE:
        return parseForceMessage(event, current, halted);
      default:
        return {};
    }
  })();

  const next: SmartRowValues = { ...current, ...updates };
  if (typeof options?.startMs === "number" && typeof options?.nowMs === "number") {
    const deltaSec = Math.max(0, Math.floor((options.nowMs - options.startMs) / 1000));
    next.elapsedtime = deltaSec;
  }
  return next;
}

export function parseV3Decrypt(event: string): string {
  if (!event || event.length < 7) return event;
  try {
    let s = "";
    for (const c of event.slice(1, 6)) {
      const v = (c.charCodeAt(0) & 0x0f) | 0x30;
      s += String.fromCharCode(v);
    }
    return event[0] + s + event.slice(6);
  } catch {
    return event;
  }
}

export function calculateKeylockResponse(keylock: string): number[] {
  if (!keylock || keylock.length < 17) return [0x23];
  const key = keylock.slice(1, 15);
  const checksum = keylock.slice(15, 17);
  const sum = Array.from(key).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const cksum = sum.toString(16).toUpperCase().padStart(4, "0").slice(-2);
  if (cksum !== checksum) return [0x23];
  const part = keylock.slice(11, 15);
  const a = Math.floor((parseInt(part, 16) * 17923) / 256);
  const result = a.toString(16).padStart(6, "0").slice(2);
  const resp = [0x0d];
  for (const c of result) resp.push(c.charCodeAt(0));
  resp.push(0x0d);
  return resp;
}
