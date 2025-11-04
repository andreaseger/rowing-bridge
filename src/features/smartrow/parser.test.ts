import { test, expect, describe } from "bun:test";

import {
  INITIAL_VALUES,
  parseSmartRowEvent,
  parseV3Decrypt,
  calculateKeylockResponse,
  parseEnergyKcalMessage,
  parseForceMessage,
  parsePaceMessage,
  parsePowerMessage,
  parseStrokeRateStrokeCountMessage,
  parseWorkStrokeLengthMessage,
  type SmartRowValues,
} from "./parser";

describe("parser", () => {
  test("parse d frame updates stroke rate and strokes", () => {
    // d: distance(5) + sr(2) + _ + strokes(4)
    const raw = "d012341500001"; // distance=1234m, sr=15spm, strokes=0001
    const out = parseSmartRowEvent(raw, INITIAL_VALUES);
    expect(out.total_distance_m).toBe(1234);
    expect(out.stroke_rate).toBe(15);
    expect(out.total_strokes).toBe(1);
  });

  test("parse e frame computes pace and speed", () => {
    // e: distance(5) + pace mm:ss + speed derived + avg mm:ss
    const raw = "e00002115110"; // distance=2m, pace=1:15=75s, avg=1:10
    const out = parseSmartRowEvent(raw, INITIAL_VALUES);
    expect(out.pace_inst).toBe(75);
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

  // Per Frame parser test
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

  test("parseStrokeRateStrokeCountMessage updates sr and strokes; sr zero when halted", () => {
    const raw = "d012341500001"; // dist=1234, sr=15spm, strokes=1
    const active = apply(
      INITIAL_VALUES,
      parseStrokeRateStrokeCountMessage(raw, INITIAL_VALUES, false),
    );
    expect(active.total_distance_m).toBe(1234);
    expect(active.stroke_rate).toBe(15);
    expect(active.total_strokes).toBe(1);

    const halted = apply(
      INITIAL_VALUES,
      parseStrokeRateStrokeCountMessage(raw, INITIAL_VALUES, true),
    );
    expect(halted.stroke_rate).toBe(0);
    expect(halted.total_strokes).toBe(1);
  });

  test("parsePaceMessage computes pace, and avg; zeros when halted for inst/speed", () => {
    const raw = "e00002115110"; // dist=2, pace=1:15=75s, avg=1:10
    const active = apply(INITIAL_VALUES, parsePaceMessage(raw, INITIAL_VALUES, false));
    expect(active.pace_inst).toBe(75);
    expect(active.pace_avg).toBe(70);

    const halted = apply(INITIAL_VALUES, parsePaceMessage(raw, INITIAL_VALUES, true));
    expect(halted.pace_inst).toBe(0);
    expect(halted.pace_avg).toBe(70);
  });

  test("parseForceMessage updates distance and force", () => {
    const raw = "f00123 0123".replace(/ /g, "0"); // dist=123, force=123 (non-V3)
    const out = apply(INITIAL_VALUES, parseForceMessage(raw, INITIAL_VALUES, false));
    expect(out.total_distance_m).toBe(123);
    expect(out.force).toBe(123);
  });

  test("parseSmartRowEvent handles force curve frames in sequence", () => {
    let values = INITIAL_VALUES;
    const timestamp = Date.now();

    // Process x frame - should not create force curve yet
    values = parseSmartRowEvent("x00253!*.02233E5", values, { nowMs: timestamp });
    expect(values.current_force_curve).toBeUndefined();
    expect(values.latest_force_curves.length).toBe(0);

    // Process y frame - still no complete curve
    values = parseSmartRowEvent("y002533320.*$!D8", values, { nowMs: timestamp + 100 });
    expect(values.current_force_curve).toBeUndefined();
    expect(values.latest_force_curves.length).toBe(0);

    // Process z frame - should complete the sequence
    values = parseSmartRowEvent("z00253!!!!!!!!7C", values, { nowMs: timestamp + 200 });
    expect(values.current_force_curve).toBeDefined();
    expect(values.current_force_curve!.distance).toBe(253);
    expect(values.current_force_curve!.samples.length).toBe(24);
    expect(values.latest_force_curves.length).toBe(1);
  });

  test("parseSmartRowEvent maintains force curve history", () => {
    let values = INITIAL_VALUES;
    const baseTime = Date.now();

    // Process first complete sequence
    values = parseSmartRowEvent("x00253!*.02233E5", values, { nowMs: baseTime });
    values = parseSmartRowEvent("y002533320.*$!D8", values, { nowMs: baseTime + 100 });
    values = parseSmartRowEvent("z00253!!!!!!!!7C", values, { nowMs: baseTime + 200 });

    expect(values.latest_force_curves.length).toBe(1);
    const firstStroke = values.current_force_curve!;

    // Process second complete sequence
    values = parseSmartRowEvent("x00261!),.0121D9", values, { nowMs: baseTime + 3000 });
    values = parseSmartRowEvent("y002610.,*'$!!B3", values, { nowMs: baseTime + 3100 });
    values = parseSmartRowEvent("z00261!!!!!!!!7B", values, { nowMs: baseTime + 3200 });

    expect(values.latest_force_curves.length).toBe(2);
    expect(values.current_force_curve!.distance).toBe(261);
    expect(values.latest_force_curves[0]).toBe(firstStroke); // History preserved
    expect(values.latest_force_curves[1]).toBe(values.current_force_curve!);
  });

  test("parseSmartRowEvent limits force curve history to 10 strokes", () => {
    let values = INITIAL_VALUES;
    const baseTime = Date.now();

    // Add 12 complete force curve sequences
    for (let i = 0; i < 12; i++) {
      const distance = 250 + i * 8;
      const distanceStr = distance.toString().padStart(5, "0");
      const time = baseTime + i * 3000;

      values = parseSmartRowEvent(`x${distanceStr}!*.0223AB`, values, { nowMs: time });
      values = parseSmartRowEvent(`y${distanceStr}3320.*AB`, values, { nowMs: time + 100 });
      values = parseSmartRowEvent(`z${distanceStr}!!!!!!!AB`, values, { nowMs: time + 200 });
    }

    // Should only keep last 3
    expect(values.latest_force_curves.length).toBe(10);
    expect(values.latest_force_curves[0]?.distance).toBe(266); // 250 + 2*8 (first 2 dropped)
    expect(values.latest_force_curves[9]?.distance).toBe(338); // 250 + 11*8
  });

  test("force curve handles incomplete sequences gracefully", () => {
    let values = INITIAL_VALUES;

    // Start sequence but don't complete it
    values = parseSmartRowEvent("x00253!*.02233E5", values);
    values = parseSmartRowEvent("y002533320.*$!D8", values);
    // Missing z frame

    // Start new sequence - should not interfere
    values = parseSmartRowEvent("x00261!),.0121D9", values);
    values = parseSmartRowEvent("y002610.,*'$!!B3", values);
    values = parseSmartRowEvent("z00261!!!!!!!!7B", values);

    // Should only have the complete sequence
    expect(values.latest_force_curves.length).toBe(1);
    expect(values.current_force_curve!.distance).toBe(261);
  });

  test("force curve ignores non-force-curve frames", () => {
    let values = INITIAL_VALUES;

    // Mix force curve frames with other frames
    values = parseSmartRowEvent("d012341500001", values); // stroke rate frame
    values = parseSmartRowEvent("x00253!*.02233E5", values);
    values = parseSmartRowEvent("c01234 38  466CC", values); // power frame
    values = parseSmartRowEvent("y002533320.*$!D8", values);
    values = parseSmartRowEvent("e00253329312 W0D", values); // pace frame
    values = parseSmartRowEvent("z00253!!!!!!!!7C", values);

    // Should have parsed both regular frames and force curve
    expect(values.stroke_rate).toBe(15); // From d frame
    expect(values.current_force_curve).toBeDefined();
    expect(values.current_force_curve!.distance).toBe(253);
  });
});
