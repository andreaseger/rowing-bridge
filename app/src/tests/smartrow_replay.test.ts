import { test, expect } from "bun:test";

import { INITIAL_VALUES, parseSmartRowEvent } from "../frontend/smartrow/parser";

// Use the recording the user captured. If this file is missing, skip the test gracefully.
const RECORDING_PATH =
  "/home/ane/code/rowing_brige/app/log/smartrow-raw-2025-09-17T19-09-37-716Z.json";

function fileExists(path: string): boolean {
  try {
    // @ts-expect-error Bun.file typing differs in test env
    return Bun.file(path).size > 0;
  } catch {
    return false;
  }
}

test("replay recorded SmartRow stream yields non-zero metrics while not halted", async () => {
  if (!fileExists(RECORDING_PATH)) {
    console.warn("Recording file not found; skipping replay test");
    return;
  }
  // @ts-expect-error Bun.file typing differs in test env
  const text = await Bun.file(RECORDING_PATH).text();
  const json = JSON.parse(text);
  const items: Array<{ t: number; d: string }> = json.items;

  let values = { ...INITIAL_VALUES };
  let halted = true;
  const startMs = 0;

  let sawNonZeroSR = false;
  let sawNonZeroPace = false;
  let sawNonZeroSpeed = false;
  let sawNonZeroWatts = false;

  for (const it of items) {
    const d = String(it.d || "");
    if (!d || d.length < 1) continue;
    if (d[0] === "f") {
      // derive halted state from recorded frame: '!' indicates halted
      halted = d.includes("!");
    }
    if (/[a-f]/.test(d[0])) {
      values = parseSmartRowEvent(d, values, { halted, startMs, nowMs: it.t });
      if (!halted) {
        if (values.stroke_rate > 0) sawNonZeroSR = true;
        if (values.pace_inst > 0) sawNonZeroPace = true;
        if (values.speed > 0) sawNonZeroSpeed = true;
        if (values.watts > 0) sawNonZeroWatts = true;
      }
    }
  }

  expect(values.elapsedtime).toBeGreaterThan(0);
  expect(sawNonZeroSR).toBe(true);
  expect(sawNonZeroPace).toBe(true);
  expect(sawNonZeroSpeed).toBe(true);
  expect(sawNonZeroWatts).toBe(true);
});
