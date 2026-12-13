import { describe, expect, test } from "bun:test";

import { spreadAngles } from "./FinishGauge";

describe("spreadAngles", () => {
  test("leaves well separated badges alone", () => {
    expect(spreadAngles([200, 300, 250])).toEqual([200, 300, 250]);
  });

  test("pushes clustered badges apart, keeping input order", () => {
    // short session: all highlights within a few metres of each other
    const out = spreadAngles([190, 188, 189, 260]);
    const sorted = [...out].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) {
      expect(sorted[i]! - sorted[i - 1]!).toBeGreaterThanOrEqual(8.5);
    }
    expect(out[1]).toBe(188); // earliest stays put
    expect(out[3]).toBe(260);
  });
});
