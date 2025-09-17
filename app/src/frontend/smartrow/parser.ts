import { FRAMES } from "./frames";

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
};

function sanitizeEvent(raw: string): string {
  if (!raw) return raw;
  // Remove trailing checksum patterns like " WF0" or " AB" (space + letters/digits)
  const stripped = raw.replace(/\s+[A-Z]?[0-9A-F]{2}$/i, "");
  return stripped.replace(/ /g, "0");
}

export function parseSmartRowEvent(
  rawEvent: string,
  current: SmartRowValues,
  options?: { halted?: boolean; startMs?: number; nowMs?: number },
): SmartRowValues {
  const event = sanitizeEvent(rawEvent);
  if (!event || event.length < 1) return current;
  const next: SmartRowValues = { ...current };
  const type = event[0];
  const halted = options?.halted === true;
  switch (type) {
    case FRAMES.ENERGY_KCAL_MESSAGE: {
      next.total_distance_m = parseInt(event.slice(1, 6)) || current.total_distance_m;
      next.total_kcal = parseInt(event.slice(6, 10)) || current.total_kcal;
      break;
    }
    case FRAMES.WORK_STROKE_LENGTH_MESSAGE: {
      next.total_distance_m = parseInt(event.slice(1, 6)) || current.total_distance_m;
      next.work = (parseInt(event.slice(7, 11)) || 0) / 10.0;
      next.stroke_length = parseInt(event.slice(11, 14)) || current.stroke_length;
      break;
    }
    case FRAMES.POWER_MESSAGE: {
      next.total_distance_m = parseInt(event.slice(1, 6)) || current.total_distance_m;
      next.watts = halted ? 0 : parseInt(event.slice(6, 9)) || current.watts;
      next.watts_avg = (parseInt(event.slice(9, 14)) || 0) / 10.0;
      break;
    }
    case FRAMES.STROKE_RATE_STROKE_COUNT_MESSAGE: {
      next.total_distance_m = parseInt(event.slice(1, 6)) || current.total_distance_m;
      next.stroke_rate = halted ? 0 : (parseInt(event.slice(6, 8)) || 0) * 2;
      next.total_strokes = parseInt(event.slice(9, 13)) || current.total_strokes;
      break;
    }
    case FRAMES.PACE_MESSAGE: {
      next.total_distance_m = parseInt(event.slice(1, 6)) || current.total_distance_m;
      const paceInst =
        (parseInt(event[6] ?? "0") || 0) * 60 + (parseInt(event.slice(7, 9) || "0") || 0);
      if (halted) {
        next.pace_inst = 0;
        next.speed = 0;
      } else {
        next.pace_inst = paceInst;
        next.speed = paceInst !== 0 ? Math.floor((500 * 100) / paceInst) : 0;
      }
      const paceAvg =
        (parseInt(event[9] ?? "0") || 0) * 60 + (parseInt(event.slice(10, 12) || "0") || 0);
      next.pace_avg = paceAvg;
      break;
    }
    case FRAMES.FORCE_MESSAGE: {
      next.total_distance_m = parseInt(event.slice(1, 6)) || current.total_distance_m;
      // force present only for non-V3
      next.force = parseInt(event.slice(7, 11)) || current.force;
      break;
    }
    default:
      break;
  }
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
