import { test, expect } from "bun:test";

import { recording } from "./helpers";
import { parseSmartRowEvent, INITIAL_VALUES } from "../frontend/smartrow/parser";

test("force curve parsing with real recording data", async () => {
  // Load the actual recording data
  const recordingPath = recording("smartrow-raw-2025-09-20T21-26-39-755Z.json");
  const recordingFile = Bun.file(recordingPath);
  const recordingData = await recordingFile.json();

  let values = INITIAL_VALUES;
  let completedStrokes = 0;
  const startMs = recordingData.started_ms;

  // Process all frames from the recording
  for (const item of recordingData.items) {
    const frame = item.d;
    const nowMs = startMs + item.t;

    const newValues = parseSmartRowEvent(frame, values, {
      halted: false,
      startMs,
      nowMs,
    });

    // Check if we got a new force curve
    if (
      newValues.current_force_curve &&
      newValues.current_force_curve !== values.current_force_curve
    ) {
      completedStrokes++;
      const stroke = newValues.current_force_curve;

      // Validate the stroke data
      expect(stroke.distance).toBeGreaterThan(0);
      expect(stroke.samples.length).toBeGreaterThanOrEqual(10); // Should have reasonable number of samples
      expect(stroke.samples.length).toBeLessThanOrEqual(20); // But not too many
      expect(stroke.isComplete).toBe(true);

      // Check that force values are in valid range (0-19)
      stroke.samples.forEach((sample) => {
        expect(sample.force).toBeGreaterThanOrEqual(0);
        expect(sample.force).toBeLessThanOrEqual(19);
        expect(sample.position).toBeGreaterThanOrEqual(0);
        expect(sample.position).toBeLessThan(25); // Reasonable position range
      });

      // Check that positions are sequential
      for (let i = 1; i < stroke.samples.length; i++) {
        expect(stroke.samples[i]?.position).toBeGreaterThan(stroke.samples[i - 1]?.position || 0);
      }
    }

    values = newValues;
  }

  // Validate overall results
  expect(completedStrokes).toBeGreaterThan(15); // Should have captured multiple strokes
  expect(completedStrokes).toBeLessThan(25); // But not an unreasonable number
  expect(values.latest_force_curves.length).toBeGreaterThan(0);
  expect(values.latest_force_curves.length).toBeLessThanOrEqual(10); // Respects history limit

  // Check that the last stroke has realistic data
  const lastStroke = values.current_force_curve!;
  const forces = lastStroke.samples.map((s) => s.force);
  const maxForce = Math.max(...forces);
  const avgForce = forces.reduce((a, b) => a + b, 0) / forces.length;

  expect(maxForce).toBeGreaterThan(5); // Should have some meaningful force
  expect(avgForce).toBeGreaterThan(2); // Average should be reasonable
  expect(avgForce).toBeLessThan(maxForce); // Average should be less than peak
});

test("force curve stroke timing analysis with real data", async () => {
  const recordingPath = recording("smartrow-raw-2025-09-20T21-26-39-755Z.json");
  const recordingFile = Bun.file(recordingPath);
  const recordingData = await recordingFile.json();

  let values = INITIAL_VALUES;
  const strokeTimings: number[] = [];
  const startMs = recordingData.started_ms;

  for (const item of recordingData.items) {
    const frame = item.d;
    const nowMs = startMs + item.t;

    const newValues = parseSmartRowEvent(frame, values, {
      halted: false,
      startMs,
      nowMs,
    });

    if (
      newValues.current_force_curve &&
      newValues.current_force_curve !== values.current_force_curve
    ) {
      if (newValues.current_force_curve.timestamp) {
        strokeTimings.push(newValues.current_force_curve.timestamp);
      }
    }

    values = newValues;
  }

  // Analyze stroke timing intervals
  const intervals: number[] = [];
  for (let i = 1; i < strokeTimings.length; i++) {
    const current = strokeTimings[i];
    const previous = strokeTimings[i - 1];
    if (current !== undefined && previous !== undefined) {
      intervals.push(current - previous);
    }
  }

  if (intervals.length > 0) {
    const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
    const strokeRate = 60000 / avgInterval; // strokes per minute

    // Validate stroke rate is reasonable for rowing
    expect(strokeRate).toBeGreaterThan(15); // At least 15 spm
    expect(strokeRate).toBeLessThan(35); // Less than 35 spm (reasonable for steady state)

    // Check that intervals are relatively consistent (not wildly varying)
    const maxInterval = Math.max(...intervals);
    const minInterval = Math.min(...intervals);
    const variationRatio = maxInterval / minInterval;
    expect(variationRatio).toBeLessThan(3); // Shouldn't vary by more than 3x
  }
});

test("force curve pattern analysis with real data", async () => {
  const recordingPath = recording("smartrow-raw-2025-09-20T21-26-39-755Z.json");
  const recordingFile = Bun.file(recordingPath);
  const recordingData = await recordingFile.json();

  let values = INITIAL_VALUES;
  const forceProfiles: number[][] = [];
  const startMs = recordingData.started_ms;

  for (const item of recordingData.items) {
    const frame = item.d;
    const nowMs = startMs + item.t;

    const newValues = parseSmartRowEvent(frame, values, {
      halted: false,
      startMs,
      nowMs,
    });

    if (
      newValues.current_force_curve &&
      newValues.current_force_curve !== values.current_force_curve
    ) {
      const forces = newValues.current_force_curve.samples.map((s) => s.force);
      forceProfiles.push(forces);
    }

    values = newValues;
  }

  if (forceProfiles.length > 0) {
    // Analyze force curve patterns
    const peakPositions: number[] = [];
    const peakForces: number[] = [];

    forceProfiles.forEach((profile) => {
      const maxForce = Math.max(...profile);
      const peakPosition = profile.indexOf(maxForce);
      peakPositions.push(peakPosition);
      peakForces.push(maxForce);
    });

    // Peak should typically occur in the middle portion of the stroke (not at start/end)
    const avgPeakPosition = peakPositions.reduce((a, b) => a + b, 0) / peakPositions.length;
    expect(avgPeakPosition).toBeGreaterThan(2); // Not at the very beginning
    expect(avgPeakPosition).toBeLessThan(12); // Not at the very end

    // Peak forces should be consistent within reasonable bounds
    const avgPeakForce = peakForces.reduce((a, b) => a + b, 0) / peakForces.length;
    const maxPeakForce = Math.max(...peakForces);
    const minPeakForce = Math.min(...peakForces);

    expect(avgPeakForce).toBeGreaterThan(10); // Reasonable peak force
    expect(maxPeakForce / minPeakForce).toBeLessThan(2.5); // Peaks shouldn't vary too wildly
  }
});
