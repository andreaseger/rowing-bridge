const DASH = "–";
const MINUS = "−";

function valid(sec: number | null | undefined): sec is number {
  return sec != null && Number.isFinite(sec) && sec > 0;
}

/** Elapsed clock: m:ss below an hour, h:mm:ss above (seconds are floored) */
export function formatElapsedCompact(totalSeconds?: number): string {
  if (totalSeconds == null || totalSeconds < 0 || !Number.isFinite(totalSeconds)) return "0:00";
  const sec = Math.floor(totalSeconds);
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const seconds = Math.floor(sec % 60)
    .toString()
    .padStart(2, "0");
  if (hours > 0) {
    const mm = minutes.toString().padStart(2, "0");
    return `${hours}:${mm}:${seconds}`;
  }
  return `${minutes}:${seconds}`;
}

/** Duration rounded to whole seconds: m:ss / h:mm:ss */
export function formatDuration(totalSeconds?: number): string {
  if (totalSeconds == null || !Number.isFinite(totalSeconds)) return "0:00";
  return formatElapsedCompact(Math.round(totalSeconds));
}

/** Pace per 500 m: "2:14.3" (decimals = 1) or "2:14"; a dash pattern when unknown */
export function formatPace(sec?: number | null, decimals: 0 | 1 = 1): string {
  if (!valid(sec)) return decimals ? `${DASH}:${DASH}${DASH}.${DASH}` : `${DASH}:${DASH}${DASH}`;
  const factor = decimals ? 10 : 1;
  const rounded = Math.round(sec * factor) / factor;
  const m = Math.floor(rounded / 60);
  const s = rounded - m * 60;
  const ss = decimals ? s.toFixed(1).padStart(4, "0") : String(Math.round(s)).padStart(2, "0");
  return `${m}:${ss}`;
}

/** Signed seconds: "−16.4 s", "+5.2 s" */
export function formatDelta(sec: number, decimals = 1, unit = " s"): string {
  if (!Number.isFinite(sec)) return DASH;
  const v = Math.abs(sec).toFixed(decimals);
  if (Number(v) === 0) return `±${v}${unit}`;
  return `${sec < 0 ? MINUS : "+"}${v}${unit}`;
}

/** Whole metres with thousands separators: "3,247" */
export function formatDistance(m?: number): string {
  if (m == null || !Number.isFinite(m)) return "0";
  return Math.max(0, Math.floor(m)).toLocaleString("en-US");
}

export function formatInt(v?: number | null): string {
  if (v == null || !Number.isFinite(v)) return DASH;
  return String(Math.round(v));
}

export function formatOneDecimal(v?: number | null): string {
  if (v == null || !Number.isFinite(v)) return DASH;
  return v.toFixed(1);
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Mon 6 Oct 2025" (local time) */
export function formatDate(ms: number): string {
  const d = new Date(ms);
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "13:26" (local time, 24 h) */
export function formatTimeOfDay(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
