import { test, expect } from "bun:test";

import {
  INITIAL_VALUES,
  parseSmartRowEvent,
  parseV3Decrypt,
  calculateKeylockResponse,
  parseForceCurveSequence,
  parseEnergyKcalMessage,
  parseForceMessage,
  parsePaceMessage,
  parsePowerMessage,
  parseStrokeRateStrokeCountMessage,
  parseWorkStrokeLengthMessage,
  type SmartRowValues,
} from "./parser";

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

// Force Curve Tests

test("parseForceCurveSequence decodes x/y/z frames correctly", () => {
  // Real force curve sequence from recording data
  const xFrame = "x00253!*.02233E5"; // ! followed by *.02233
  const yFrame = "y002533320.*$!D8"; // 3320.*$!
  const zFrame = "z00253!!!!!!!!7C"; // padding

  const stroke = parseForceCurveSequence(xFrame, yFrame, zFrame, 1000);

  expect(stroke.distance).toBe(253);
  expect(stroke.isComplete).toBe(true);
  expect(stroke.timestamp).toBe(1000);
  expect(stroke.samples.length).toBe(15); // 7 from x + 8 from y

  // Check force values (ASCII 33-52 maps to 0-19)
  // * = ASCII 42 = 42-33 = 9
  // . = ASCII 46 = 46-33 = 13
  // 0 = ASCII 48 = 48-33 = 15
  expect(stroke.samples[0]?.force).toBe(9); // *
  expect(stroke.samples[1]?.force).toBe(13); // .
  expect(stroke.samples[2]?.force).toBe(15); // 0

  // Check positions
  expect(stroke.samples[0]?.position).toBe(0); // First sample
  expect(stroke.samples[7]?.position).toBe(7); // First Y frame sample
  expect(stroke.samples[14]?.position).toBe(14); // Last sample
});

test("force curve character encoding maps ASCII correctly", () => {
  // Test the ASCII 33-76 to 0-43 mapping
  const testFrames = [
    ["x00100!!!!!!!!AB", "y00100!!!!!!!!AB", "z00100!!!!!!!!AB"], // All zeros
    ["x00100!\"#$%&'AB", "y00100()*+,-./AB", "z00100!!!!!!!!AB"], // Sequential chars
    ["x00100!56789:AB", "y00100;<=>?@ABAB", "z00100!!!!!!!!AB"], // Extended range chars up to @
    ["x00100!EFGHIJAB", "y00100KLMNOPABAB", "z00100!!!!!!!!AB"], // Highest range chars E-L
  ];

  const stroke1 = parseForceCurveSequence(...(testFrames[0] as [string, string, string]));
  expect(stroke1.samples.every((s) => s.force === 0)).toBe(true);

  const stroke2 = parseForceCurveSequence(...(testFrames[1] as [string, string, string]));
  // X frame: !"#$%&' (skip initial !) = "#$%&' = positions 1,2,3,4,5,6
  // Y frame: ()*+,-./ = positions 7,8,9,10,11,12,13,14
  const expectedForces = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]; // " to /
  stroke2.samples.forEach((sample, i) => {
    expect(sample.force).toBe(expectedForces[i]!);
  });

  // Test extended range up to @
  const stroke3 = parseForceCurveSequence(...(testFrames[2] as [string, string, string]));
  const extendedForces = [20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33]; // 5 to B (ASCII 53-65)
  stroke3.samples.forEach((sample, i) => {
    expect(sample.force).toBe(extendedForces[i]!);
  });

  // Test highest range E-L (ASCII 69-76) and verify unsupported chars return 0
  const stroke4 = parseForceCurveSequence(...(testFrames[3] as [string, string, string]));

  // X frame: EFGHIJ (positions 0-5)
  expect(stroke4.samples[0]?.force).toBe(36); // E (69-33)
  expect(stroke4.samples[1]?.force).toBe(37); // F (70-33)
  expect(stroke4.samples[2]?.force).toBe(38); // G (71-33)
  expect(stroke4.samples[3]?.force).toBe(39); // H (72-33)
  expect(stroke4.samples[4]?.force).toBe(40); // I (73-33)
  expect(stroke4.samples[5]?.force).toBe(41); // J (74-33)

  // Y frame: KLMNOPAB (positions 6-13) - K,L supported, M-P unsupported, A,B supported
  expect(stroke4.samples[6]?.force).toBe(42); // K (75-33)
  expect(stroke4.samples[7]?.force).toBe(43); // L (76-33)
  expect(stroke4.samples[8]?.force).toBe(0); // M (unsupported)
  expect(stroke4.samples[9]?.force).toBe(0); // N (unsupported)
  expect(stroke4.samples[10]?.force).toBe(0); // O (unsupported)
  expect(stroke4.samples[11]?.force).toBe(0); // P (unsupported)
  expect(stroke4.samples[12]?.force).toBe(32); // A (65-33)
  expect(stroke4.samples[13]?.force).toBe(33); // B (66-33)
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
  expect(values.current_force_curve!.samples.length).toBe(15);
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

  // Should only keep last 10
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
