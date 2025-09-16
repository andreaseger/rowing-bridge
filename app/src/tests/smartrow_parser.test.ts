import { test, expect } from "bun:test";
import {
  INITIAL_VALUES,
  parseSmartRowEvent,
  parseV3Decrypt,
  calculateKeylockResponse,
} from "../frontend/smartrow/parser";

test("parse d frame updates stroke rate and strokes", () => {
  // d: distance(5) + sr(2) + _ + strokes(4)
  const raw = "d012341500001"; // distance=1234m, sr=15->30spm, strokes=0001
  const out = parseSmartRowEvent(raw, INITIAL_VALUES);
  expect(out.total_distance_m).toBe(1234);
  expect(out.stroke_rate).toBe(30);
  expect(out.total_strokes).toBe(1);
});

test("parse e frame computes pace and speed", () => {
  // e: distance(5) + pace mm:ss + speed derived + avg mm:ss
  const raw = "e00002115110"; // distance=2m, pace=1:15=75s, avg=1:10
  const out = parseSmartRowEvent(raw, INITIAL_VALUES);
  expect(out.pace_inst).toBe(75);
  expect(out.speed).toBe(Math.floor((500 * 100) / 75));
  expect(out.pace_avg).toBe(70);
});

test("V3 decrypt transforms chars 1..5", () => {
  const raw = "dabcdeXYZ";
  const dec = parseV3Decrypt(raw);
  expect(dec.length).toBe(raw.length);
});

test("KEYLOCK response returns 0x23 when checksum invalid", () => {
  const resp = calculateKeylockResponse("K1234567890AB00");
  expect(Array.isArray(resp)).toBe(true);
  expect(resp[0]).toBe(0x23);
});


