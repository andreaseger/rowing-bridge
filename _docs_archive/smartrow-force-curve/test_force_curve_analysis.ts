#!/usr/bin/env bun

/**
 * Test script to analyze SmartRow force curve data
 */

import { analyzeForceCurves } from "./force_curve_decoder";

async function main() {
  try {
    // Load the recording data
    // const recordingPath = '../../src/tests/recordings/smartrow-raw-2025-09-25T21-51-55-634Z.json';
    const recordingPath = "../../src/tests/recordings/smartrow-raw-2025-09-20T21-26-39-755Z.json";
    const recordingFile = Bun.file(recordingPath);
    const recordingData = await recordingFile.json();

    console.log(`Loaded recording with ${recordingData.items.length} items`);
    console.log(`Recording duration: ${recordingData.stopped_ms - recordingData.started_ms}ms`);

    // Run the analysis
    const results = analyzeForceCurves(recordingData.items);

    // Additional detailed analysis
    console.log("\n=== DETAILED SEQUENCE ANALYSIS ===");

    for (let i = 0; i < Math.min(5, results.sequences.length); i++) {
      const seq = results.sequences[i];
      if (!seq) continue;

      console.log(`\nSequence ${i + 1}:`);
      console.log(`  Distance: ${seq.distance}m`);
      console.log(`  X: ${seq.xFrame}`);
      console.log(`  Y: ${seq.yFrame}`);
      console.log(`  Z: ${seq.zFrame}`);

      // Analyze data sections
      const xData = seq.xFrame.slice(7, -2); // Skip distance and initial !
      const yData = seq.yFrame.slice(6, -2);
      const zData = seq.zFrame.slice(6, -2);

      console.log(`  X data: "${xData}" (length: ${xData.length})`);
      console.log(`  Y data: "${yData}" (length: ${yData.length})`);
      console.log(`  Z data: "${zData}" (length: ${zData.length})`);
    }

    // Look for patterns in timing
    console.log("\n=== TIMING ANALYSIS ===");
    const timings = results.sequences
      .filter((seq): seq is NonNullable<typeof seq> => seq != null)
      .map((seq, i) => ({
        sequence: i + 1,
        timestamp: seq.timestamp,
        distance: seq.distance,
      }));

    for (let i = 1; i < Math.min(10, timings.length); i++) {
      const currentTiming = timings[i];
      const previousTiming = timings[i - 1];
      if (!currentTiming || !previousTiming) continue;

      const deltaTime = currentTiming.timestamp! - previousTiming.timestamp!;
      const deltaDistance = currentTiming.distance - previousTiming.distance;
      console.log(`Stroke ${i}: ${deltaTime}ms, ${deltaDistance}m distance`);
    }

    // Character set analysis
    console.log("\n=== CHARACTER SET ANALYSIS ===");
    const allChars = new Set<string>();

    for (const seq of results.sequences) {
      const xData = seq.xFrame.slice(7, -2);
      const yData = seq.yFrame.slice(6, -2);
      const zData = seq.zFrame.slice(6, -2);

      for (const char of xData + yData + zData) {
        allChars.add(char);
      }
    }

    console.log("All characters found:", Array.from(allChars).sort());
    console.log("Character count:", allChars.size);

    // ASCII analysis
    console.log("\nASCII values:");
    const charCodes = Array.from(allChars)
      .map((char) => ({
        char,
        ascii: char.charCodeAt(0),
        hex: char.charCodeAt(0).toString(16),
      }))
      .sort((a, b) => a.ascii - b.ascii);

    console.log(charCodes);
  } catch (error) {
    console.error("Error running analysis:", error);
  }
}

main();
