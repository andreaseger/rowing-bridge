import { describe, expect, test } from "bun:test";

import { formatElapsedCompact, formatPaceSecondsPer500m, formatSpeed } from "./format";

describe("formatPaceSecondsPer500m", () => {
  test("returns dash for invalid", () => {
    expect(formatPaceSecondsPer500m(undefined)).toBe("-");
    expect(formatPaceSecondsPer500m(0)).toBe("-");
  });
  test("formats minutes and seconds", () => {
    expect(formatPaceSecondsPer500m(120)).toBe("2:00/500m");
    expect(formatPaceSecondsPer500m(95)).toBe("1:35/500m");
  });
});

describe("formatElapsedCompact", () => {
  test("mm:ss under an hour", () => {
    expect(formatElapsedCompact(0)).toBe("0:00");
    expect(formatElapsedCompact(32)).toBe("0:32");
    expect(formatElapsedCompact(65)).toBe("1:05");
  });
  test("hh:mm:ss at or above hour", () => {
    expect(formatElapsedCompact(3600)).toBe("1:00:00");
    expect(formatElapsedCompact(3665)).toBe("1:01:05");
  });
});

describe("formatSpeed", () => {
  test("returns dash for invalid", () => {
    expect(formatSpeed(undefined)).toBe("-");
    expect(formatSpeed(0)).toBe("-");
  });
  test("formats speed as km/h", () => {
    expect(formatSpeed(5)).toBe("18.0 km/h");
  });
});
