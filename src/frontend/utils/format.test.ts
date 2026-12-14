import { describe, expect, test } from "bun:test";

import {
  formatDate,
  formatDelta,
  formatDistance,
  formatDuration,
  formatElapsedCompact,
  formatPace,
  formatTimeOfDay,
} from "./format";

describe("formatPace", () => {
  test("placeholder for unknown / halted", () => {
    expect(formatPace(undefined)).toBe("–:––.–");
    expect(formatPace(0)).toBe("–:––.–");
    expect(formatPace(NaN, 0)).toBe("–:––");
  });
  test("tenths", () => {
    expect(formatPace(134.33)).toBe("2:14.3");
    expect(formatPace(120)).toBe("2:00.0");
    expect(formatPace(59.96)).toBe("1:00.0");
    expect(formatPace(95.04)).toBe("1:35.0");
  });
  test("whole seconds", () => {
    expect(formatPace(135, 0)).toBe("2:15");
    expect(formatPace(129.6, 0)).toBe("2:10");
  });
});

describe("formatElapsedCompact", () => {
  test("mm:ss under an hour", () => {
    expect(formatElapsedCompact(0)).toBe("0:00");
    expect(formatElapsedCompact(32)).toBe("0:32");
    expect(formatElapsedCompact(65.9)).toBe("1:05");
  });
  test("hh:mm:ss at or above hour", () => {
    expect(formatElapsedCompact(3600)).toBe("1:00:00");
    expect(formatElapsedCompact(3665)).toBe("1:01:05");
  });
  test("duration rounds", () => {
    expect(formatDuration(65.6)).toBe("1:06");
  });
});

describe("misc", () => {
  test("formatDelta", () => {
    expect(formatDelta(-16.43)).toBe("−16.4 s");
    expect(formatDelta(5.2)).toBe("+5.2 s");
    expect(formatDelta(0.01)).toBe("±0.0 s");
  });
  test("formatDistance", () => {
    expect(formatDistance(3247.9)).toBe("3,247");
    expect(formatDistance(undefined)).toBe("0");
  });
  test("date and time of day", () => {
    const ms = new Date(2025, 9, 6, 13, 26).getTime();
    expect(formatDate(ms)).toBe("Mon 6 Oct 2025");
    expect(formatTimeOfDay(ms)).toBe("13:26");
  });
});
