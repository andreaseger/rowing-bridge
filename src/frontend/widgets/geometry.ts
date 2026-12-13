/** Point on a circle; angle in degrees clockwise from 12 o'clock */
export function polar(r: number, deg: number, cx = 0, cy = 0): [number, number] {
  const rad = (deg * Math.PI) / 180;
  return [cx + r * Math.sin(rad), cy - r * Math.cos(rad)];
}

/** Clockwise arc from a0 to a1 (degrees from 12 o'clock) */
export function arcPath(r: number, a0: number, a1: number, cx = 0, cy = 0): string {
  // a full circle would start and end on the same point and draw nothing
  a1 = Math.min(a1, a0 + 359.9);
  const [x0, y0] = polar(r, a0, cx, cy);
  const [x1, y1] = polar(r, a1, cx, cy);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Linear scale */
export const scale =
  (d0: number, d1: number, r0: number, r1: number) =>
  (v: number): number =>
    d1 === d0 ? (r0 + r1) / 2 : r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);

/** SVG path through points; NaN / null y values break the line */
export function linePath(points: [number, number | null][]): string {
  let d = "";
  let pen = false;
  for (const [x, y] of points) {
    if (y == null || !Number.isFinite(y)) {
      pen = false;
      continue;
    }
    d += `${pen ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
    pen = true;
  }
  return d;
}

/** A "nice" upper bound for an axis */
export function niceCeil(v: number, steps = [1, 2, 2.5, 5, 10]): number {
  if (!(v > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const s of steps) if (s * p >= v) return s * p;
  return 10 * p;
}
