import { test, expect, describe, afterEach, beforeEach } from "bun:test";

import { charToForceValue, parseForceCurveSequence } from "./force-curve";

describe("force curve", () => {
  let _log: typeof console.log;
  let _warn: typeof console.warn;

  beforeEach(() => {
    _log = console.log;
    _warn = console.warn;
    // silence
    console.log = (..._args: any[]) => {};
    console.warn = (..._args: any[]) => {};
  });

  afterEach(() => {
    // restore
    console.log = _log;
    console.warn = _warn;
  });

  test("parseForceCurveSequence decodes x/y/z frames correctly", () => {
    // Real force curve sequence from recording data
    const xFrame = "x00253!*.02233E5"; // !*.02233
    const yFrame = "y002534320.*$!D8"; // 4320.*$!
    const zFrame = "z00253!!!!!!!!7C"; // padding

    const stroke = parseForceCurveSequence(xFrame, yFrame, zFrame, 1000);

    expect(stroke.distance).toBe(253);
    expect(stroke.isComplete).toBe(true);
    expect(stroke.timestamp).toBe(1000);
    expect(stroke.samples.length).toBe(24); // 3 * 8

    // Check force values (ASCII 33-84 maps to 0-51)
    // * = ASCII 42 = 42-33 = 9
    // . = ASCII 46 = 46-33 = 13
    // 0 = ASCII 48 = 48-33 = 15
    expect(stroke.samples[0]?.force).toBe(0); // *
    expect(stroke.samples[1]?.force).toBe(9); // *
    expect(stroke.samples[2]?.force).toBe(13); // .
    expect(stroke.samples[3]?.force).toBe(15); // 0
    // boundtry between x and y
    expect(stroke.samples[7]?.force).toBe(18); // 3
    expect(stroke.samples[8]?.force).toBe(19); // 3

    // Check positions
    expect(stroke.samples[0]?.position).toBe(0);
    expect(stroke.samples[7]?.position).toBe(7);
    expect(stroke.samples[14]?.position).toBe(14);
    expect(stroke.samples[23]?.position).toBe(23);
  });

  test("charToForceValue maps ASCII correctly", () => {
    // Test lower bound
    expect(charToForceValue("!")).toBe(0); // ASCII 33
    // Test upper bound inside known range
    expect(charToForceValue("V")).toBe(53); // ASCII 86

    // Test some values within the valid range
    expect(charToForceValue('"')).toBe(1); // ASCII 34
    expect(charToForceValue("0")).toBe(15); // ASCII 48
    expect(charToForceValue("A")).toBe(32); // ASCII 65

    // Test just below lower bound
    expect(charToForceValue(" ")).toBe(0); // ASCII 32 (invalid, should default to 0)
    // Test just above upper bound
    expect(charToForceValue("W")).toBe(0); // ASCII 87
    expect(charToForceValue("X")).toBe(0); // ASCII 88
    expect(charToForceValue("Y")).toBe(0); // ASCII 89
    expect(charToForceValue("Z")).toBe(0); // ASCII 90

    // Test non-force characters (e.g. lowercase letters and symbols outside range)
    expect(charToForceValue("a")).toBe(0); // ASCII 97
    expect(charToForceValue("v")).toBe(0); // ASCII 118
    expect(charToForceValue("z")).toBe(0); // ASCII 122
    expect(charToForceValue("~")).toBe(0); // ASCII 126

    // Test numeric characters within force range
    expect(charToForceValue("5")).toBe(20); // ASCII 53

    // Test passing an empty string throws (or returns 0 by fallback)
    expect(() => charToForceValue("")).not.toThrow();

    // Test passing multi-character string throws or only considers first character
    expect(charToForceValue("!extra")).toBe(0);
  });
});
