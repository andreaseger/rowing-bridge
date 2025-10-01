import { describe, expect, test } from "bun:test";

import { ReplayPlayer } from "./player";
import { type Recording } from "../../frontend/recorder";

function makeRecording(items: { t: number; d: string }[]): Recording {
  return {
    version: 1,
    started_ms: Date.now() - 10_000,
    stopped_ms: Date.now(),
    active: false,
    source: "smartrow",
    items,
  };
}

describe("ReplayPlayer", () => {
  test("emits telemetry and force-curve from a minimal sequence", async () => {
    const items = [
      // basic stats frames
      { t: 100, d: "a012340050" }, // distance+kcal
      { t: 200, d: "b012340123045" }, // work + stroke len
      { t: 300, d: "c01234080 0123".replace(" ", "0") }, // watts + avg
      { t: 400, d: "d012340701 0005".replace(" ", "0") }, // stroke rate (7)->7 spm? encoded; total strokes 5
      { t: 500, d: "e0123401550150" }, // pace 1:55, avg 1:50
      // force curve frames (x,y,z)
      { t: 600, d: "x01234!" + "#$%&'(" + "AB" },
      { t: 700, d: "y01234)*/+,-." },
      { t: 800, d: "z01234/0000".replace(/0/g, "!") },
    ];
    const rec = makeRecording(items);

    const telemetryEvents: any[] = [];
    const strokeEvents: any[] = [];

    const player = new ReplayPlayer({
      onTelemetry: (t) => telemetryEvents.push(t),
      onForceCurve: (s) => strokeEvents.push(s),
    });

    player.load(rec);
    player.start();

    // fast-forward playback to completion
    await player.flush();

    expect(telemetryEvents.length).toBeGreaterThan(0);
    const last = telemetryEvents[telemetryEvents.length - 1];
    expect(last.strokeCount).toBeGreaterThanOrEqual(5);
    expect(strokeEvents.length).toBe(1);
    expect(strokeEvents[0].samples.length).toBeGreaterThan(0);
  });

  test("start/stop/reset controls affect playback", async () => {
    const items = [
      { t: 100, d: "a000010001" },
      { t: 200, d: "a000020002" },
      { t: 300, d: "a000030003" },
    ];
    const rec = makeRecording(items);

    const ticks: number[] = [];
    const player = new ReplayPlayer({ onTick: (ms) => ticks.push(ms) });
    player.load(rec);

    player.start();
    await player.step();
    player.stop();
    const countAfterStop = ticks.length;
    await player.step();
    expect(ticks.length).toBe(countAfterStop); // no progress while stopped

    player.reset();
    expect(player.getPositionMs()).toBe(0);
  });
});
