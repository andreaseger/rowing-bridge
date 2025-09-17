import { test, expect } from "bun:test";

import { INITIAL_VALUES, parseSmartRowEvent } from "../frontend/smartrow/parser";

const RECORDING = "/home/ane/code/rowing_brige/app/log/smartrow-raw-2025-09-17T19-40-47-926Z.json";

function exists(p: string): boolean {
  try {
    // @ts-expect-error Bun.file typing differs in test env
    return Bun.file(p).size > 0;
  } catch {
    return false;
  }
}

test("stroke rate is consistent with strokes/time (within ~x1 or ~x2)", async () => {
  if (!exists(RECORDING)) return;
  // @ts-expect-error Bun.file typing differs in test env
  const text = await Bun.file(RECORDING).text();
  const json = JSON.parse(text);
  const items: Array<{ t: number; d: string }> = json.items;

  let v = { ...INITIAL_VALUES };
  let halted = true;
  let lastStrokes = 0;
  let lastT = 0;
  const ratios: number[] = [];

  for (const it of items) {
    const d = String(it.d || "");
    if (!d) continue;
    if (d[0] === "f") halted = d.includes("!");
    if (!/[a-f]/.test(d[0])) continue;

    const prevStrokes = v.total_strokes;
    v = parseSmartRowEvent(d, v, { halted, startMs: 0, nowMs: it.t });

    if (!halted && v.total_strokes !== prevStrokes && lastT > 0) {
      const dt = (it.t - lastT) / 1000;
      const ds = v.total_strokes - lastStrokes;
      if (dt > 1 && ds > 0) {
        const spmDerived = (ds / dt) * 60;
        if (spmDerived > 0 && v.stroke_rate > 0) ratios.push(v.stroke_rate / spmDerived);
      }
    }
    if (v.total_strokes !== prevStrokes) {
      lastStrokes = v.total_strokes;
      lastT = it.t;
    }
  }

  if (ratios.length === 0) return;
  const median = ratios.sort((a, b) => a - b)[Math.floor(ratios.length / 2)];
  console.log("median", median);
  // Expect reported SR to be either close to 1x or close to 2x of derived
  const closeTo1 = Math.abs(median - 1) < 0.3;
  const closeTo2 = Math.abs(median - 2) < 0.3;
  expect(closeTo1 || closeTo2).toBe(true);
});
