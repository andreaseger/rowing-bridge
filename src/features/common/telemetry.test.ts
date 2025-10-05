import { test, expect } from "bun:test";

// These imports will fail until the shared modules are implemented (TDD: red phase)
import type { Telemetry, UnifiedTelemetry } from "./telemetry";

test("shared telemetry types module exists and exports expected types", () => {
  const sample: Telemetry = {
    timestampMs: Date.now(),
    strokeRateSpm: 20,
    strokeCount: 10,
  };
  const unified: UnifiedTelemetry = { ...sample, source: "smartrow" };
  expect(unified.strokeRateSpm).toBe(20);
});
