#!/usr/bin/env bun

/**
 * Test the integrated SmartRow parser with force curve support
 */

import { parseSmartRowEvent, INITIAL_VALUES } from "../../src/frontend/smartrow/parser";

async function main() {
  try {
    // Load the recording data
    const recordingPath = "../../src/tests/recordings/smartrow-raw-2025-09-20T21-26-39-755Z.json";
    const recordingFile = Bun.file(recordingPath);
    const recordingData = await recordingFile.json();

    console.log("=== INTEGRATED SMARTROW PARSER TEST ===\n");

    let currentValues = INITIAL_VALUES;
    let strokeCount = 0;
    const startMs = recordingData.started_ms;

    // Process all frames
    for (const item of recordingData.items) {
      const frame = item.d;
      const nowMs = startMs + item.t;

      const newValues = parseSmartRowEvent(frame, currentValues, {
        halted: false,
        startMs,
        nowMs,
      });

      // Check if we got a new force curve
      if (
        newValues.current_force_curve &&
        newValues.current_force_curve !== currentValues.current_force_curve
      ) {
        strokeCount++;
        const stroke = newValues.current_force_curve;

        console.log(`=== STROKE ${strokeCount} ===`);
        console.log(`Distance: ${stroke.distance}m`);
        console.log(`Samples: ${stroke.samples.length}`);
        console.log(`Complete: ${stroke.isComplete}`);

        const forces = stroke.samples.map((s: { force: number }) => s.force);
        const peakForce = Math.max(...forces);
        const avgForce = forces.reduce((a: number, b: number) => a + b, 0) / forces.length;

        console.log(`Peak force: ${peakForce}, Average: ${avgForce.toFixed(2)}`);
        console.log(`Force profile: [${forces.join(", ")}]`);

        // Show other metrics at this point
        console.log(`Stroke rate: ${newValues.stroke_rate} spm`);
        console.log(`Total strokes: ${newValues.total_strokes}`);
        console.log(`Power: ${newValues.watts}W (avg: ${newValues.watts_avg}W)`);
        console.log(
          `Pace: ${Math.floor(newValues.pace_inst / 60)}:${(newValues.pace_inst % 60).toString().padStart(2, "0")}/500m`,
        );
        console.log("");

        // Only show first 5 strokes in detail
        if (strokeCount >= 5) break;
      }

      currentValues = newValues;
    }

    console.log("=== FINAL SUMMARY ===");
    console.log(`Total force curves captured: ${currentValues.latest_force_curves.length}`);
    console.log(`Final distance: ${currentValues.total_distance_m}m`);
    console.log(`Final stroke count: ${currentValues.total_strokes}`);
    console.log(`Final elapsed time: ${currentValues.elapsedtime}s`);

    // Show force curve history
    console.log("\n=== FORCE CURVE HISTORY ===");
    currentValues.latest_force_curves.forEach((stroke: any, i: number) => {
      const forces = stroke.samples.map((s: { force: number }) => s.force);
      const peakForce = Math.max(...forces);
      console.log(
        `Stroke ${i + 1}: Distance ${stroke.distance}m, Peak force ${peakForce}, Samples ${forces.length}`,
      );
    });
  } catch (error) {
    console.error("Error running integrated parser test:", error);
  }
}

main();
