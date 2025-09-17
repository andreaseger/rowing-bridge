import { test, expect } from "bun:test";

import {
  INITIAL_VALUES,
  type SmartRowValues,
  parseEnergyKcalMessage,
  parseWorkStrokeLengthMessage,
  parsePowerMessage,
  parseStrokeRateStrokeCountMessage,
  parsePaceMessage,
  parseForceMessage,
} from "../frontend/smartrow/parser";

function apply<T extends Partial<SmartRowValues>>(cur: SmartRowValues, part: T): SmartRowValues {
  return { ...cur, ...part };
}

test("parseEnergyKcalMessage updates distance and kcal", () => {
  const raw = "a012340050"; // dist=1234, kcal=50
  const out = apply(INITIAL_VALUES, parseEnergyKcalMessage(raw, INITIAL_VALUES, false));
  expect(out.total_distance_m).toBe(1234);
  expect(out.total_kcal).toBe(50);
});

test("parseWorkStrokeLengthMessage updates work and stroke_length", () => {
  const raw = "b001230123045"; // dist=123, work=1230->123.0J, stroke_length=45cm
  const out = apply(INITIAL_VALUES, parseWorkStrokeLengthMessage(raw, INITIAL_VALUES, false));
  expect(out.total_distance_m).toBe(123);
  expect(out.work).toBeCloseTo(123.0);
  expect(out.stroke_length).toBe(45);
});

test("parsePowerMessage respects halted for watts and updates avg", () => {
  const raw = "c001232001234"; // dist=123, watts=200, avg=1234->123.4W
  const active = apply(INITIAL_VALUES, parsePowerMessage(raw, INITIAL_VALUES, false));
  expect(active.total_distance_m).toBe(123);
  expect(active.watts).toBe(200);
  expect(active.watts_avg).toBeCloseTo(123.4);

  const halted = apply(INITIAL_VALUES, parsePowerMessage(raw, INITIAL_VALUES, true));
  expect(halted.watts).toBe(0);
  expect(halted.watts_avg).toBeCloseTo(123.4);
});

test("parseStrokeRateStrokeCountMessage updates sr (x2) and strokes; sr zero when halted", () => {
  const raw = "d012341500001"; // dist=1234, sr=15->30spm, strokes=1
  const active = apply(
    INITIAL_VALUES,
    parseStrokeRateStrokeCountMessage(raw, INITIAL_VALUES, false),
  );
  expect(active.total_distance_m).toBe(1234);
  expect(active.stroke_rate).toBe(30);
  expect(active.total_strokes).toBe(1);

  const halted = apply(
    INITIAL_VALUES,
    parseStrokeRateStrokeCountMessage(raw, INITIAL_VALUES, true),
  );
  expect(halted.stroke_rate).toBe(0);
  expect(halted.total_strokes).toBe(1);
});

test("parsePaceMessage computes pace, speed and avg; zeros when halted for inst/speed", () => {
  const raw = "e00002115110"; // dist=2, pace=1:15=75s, avg=1:10
  const active = apply(INITIAL_VALUES, parsePaceMessage(raw, INITIAL_VALUES, false));
  expect(active.pace_inst).toBe(75);
  expect(active.speed).toBe(Math.floor((500 * 100) / 75));
  expect(active.pace_avg).toBe(70);

  const halted = apply(INITIAL_VALUES, parsePaceMessage(raw, INITIAL_VALUES, true));
  expect(halted.pace_inst).toBe(0);
  expect(halted.speed).toBe(0);
  expect(halted.pace_avg).toBe(70);
});

test("parseForceMessage updates distance and force", () => {
  const raw = "f00123 0123".replace(/ /g, "0"); // dist=123, force=123 (non-V3)
  const out = apply(INITIAL_VALUES, parseForceMessage(raw, INITIAL_VALUES, false));
  expect(out.total_distance_m).toBe(123);
  expect(out.force).toBe(123);
});
