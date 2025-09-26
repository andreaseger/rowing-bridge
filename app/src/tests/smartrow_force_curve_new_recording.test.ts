import { test, expect } from "bun:test";

test("validate revised force curve mapping with new recording data", async () => {
  // Load the new recording
  const recordingPath = "./src/tests/recordings/smartrow-raw-2025-09-25T21-51-55-634Z.json";
  const recordingFile = Bun.file(recordingPath);
  const recordingData = await recordingFile.json();

  // Extract force curve sequences
  const sequences: Array<{ x: string; y: string; z: string }> = [];
  let currentSequence: any = {};

  for (const item of recordingData.items) {
    const frame = item.d;
    if (!frame || frame.length < 1) continue;

    const frameType = frame[0];

    switch (frameType) {
      case "x":
        currentSequence = { x: frame };
        break;
      case "y":
        if (currentSequence.x) {
          currentSequence.y = frame;
        }
        break;
      case "z":
        if (currentSequence.x && currentSequence.y) {
          currentSequence.z = frame;
          sequences.push(currentSequence);
          currentSequence = {};
        }
        break;
    }
  }

  expect(sequences.length).toBeGreaterThan(20); // Should have many sequences

  // Analyze character range
  const allChars = new Set<string>();

  sequences.forEach((seq) => {
    const xData = seq.x.slice(7, -2); // Skip distance, !, and checksum
    const yData = seq.y.slice(6, -2); // Skip distance and checksum
    const zData = seq.z.slice(6, -2); // Skip distance and checksum

    for (const char of xData + yData + zData) {
      allChars.add(char);
    }
  });

  const asciiValues = Array.from(allChars)
    .map((char) => char.charCodeAt(0))
    .sort((a, b) => a - b);
  const minAscii = Math.min(...asciiValues);
  const maxAscii = Math.max(...asciiValues);

  console.log(
    `Character range: ASCII ${minAscii} to ${maxAscii} (${maxAscii - minAscii + 1} values)`,
  );
  console.log(`Characters: ${Array.from(allChars).sort().join(" ")}`);

  // Validate our findings
  expect(minAscii).toBe(33); // Should start at !
  expect(maxAscii).toBeGreaterThan(52); // Should extend beyond our original range
  expect(maxAscii).toBeLessThanOrEqual(68); // Should end around D

  // Test revised character mapping
  function revisedCharToForceValue(char: string): number {
    const ascii = char.charCodeAt(0);
    if (ascii >= 33 && ascii <= 68) {
      // ! to D
      return ascii - 33; // Maps ! to 0, " to 1, ..., D to 35
    }
    return 0;
  }

  // Validate that revised mapping creates realistic force curves
  const firstSequence = sequences[0];
  expect(firstSequence).toBeDefined();
  const xData = firstSequence!.x.slice(7, -2);
  const yData = firstSequence!.y.slice(6, -2);

  const xForces = Array.from(xData).map(revisedCharToForceValue);
  const yForces = Array.from(yData).map(revisedCharToForceValue);
  const allForces = [...xForces, ...yForces];

  // Force curve should have realistic characteristics
  const peakForce = Math.max(...allForces);
  const peakPosition = allForces.indexOf(peakForce);
  const avgForce = allForces.reduce((a, b) => a + b, 0) / allForces.length;

  expect(peakForce).toBeGreaterThan(0);
  expect(peakForce).toBeLessThanOrEqual(35);
  expect(peakPosition).toBeGreaterThan(0); // Peak shouldn't be at the very start
  expect(peakPosition).toBeLessThan(allForces.length - 1); // Peak shouldn't be at the very end
  expect(avgForce).toBeGreaterThan(5); // Should have meaningful average force

  console.log(
    `First stroke: Peak ${peakForce} at position ${peakPosition}/${allForces.length - 1}`,
  );
  console.log(`Force curve: [${allForces.join(", ")}]`);

  // Test multiple sequences for consistency
  let validCurves = 0;

  sequences.slice(0, 10).forEach((seq, i) => {
    const xData = seq.x.slice(7, -2);
    const yData = seq.y.slice(6, -2);
    const zData = seq.z.slice(6, -2);

    const allForces = [
      ...Array.from(xData).map(revisedCharToForceValue),
      ...Array.from(yData).map(revisedCharToForceValue),
      ...Array.from(zData)
        .filter((c) => c !== "!")
        .map(revisedCharToForceValue),
    ];

    const peakForce = Math.max(...allForces);
    const peakPosition = allForces.indexOf(peakForce);

    if (peakForce > 10 && peakPosition > 2 && peakPosition < allForces.length - 2) {
      validCurves++;
    }

    console.log(
      `Stroke ${i + 1}: Peak ${peakForce} at pos ${peakPosition}, total ${allForces.length} samples`,
    );
  });

  // Most curves should be realistic
  expect(validCurves).toBeGreaterThan(7); // At least 7 out of 10 should be valid
});

test("compare old vs new character mapping", () => {
  const testFrames = [
    "x00013!)-02467E6", // Contains chars 6,7 beyond original range
    "y00013775421.'FC", // Contains chars 5,7,F,C beyond original range
  ];

  function oldMapping(char: string): number {
    const ascii = char.charCodeAt(0);
    if (ascii >= 33 && ascii <= 52) {
      return ascii - 33; // 0-19
    }
    return 0;
  }

  function newMapping(char: string): number {
    const ascii = char.charCodeAt(0);
    if (ascii >= 33 && ascii <= 68) {
      return ascii - 33; // 0-35
    }
    return 0;
  }

  const xData = testFrames[0]!.slice(7, -2); // ")-02467"
  const yData = testFrames[1]!.slice(6, -2); // "775421.'"

  const oldXForces = Array.from(xData).map(oldMapping);
  const newXForces = Array.from(xData).map(newMapping);
  const oldYForces = Array.from(yData).map(oldMapping);
  const newYForces = Array.from(yData).map(newMapping);

  console.log("X data comparison:");
  console.log(`Data: "${xData}"`);
  console.log(`Old: [${oldXForces.join(", ")}]`);
  console.log(`New: [${newXForces.join(", ")}]`);

  console.log("Y data comparison:");
  console.log(`Data: "${yData}"`);
  console.log(`Old: [${oldYForces.join(", ")}]`);
  console.log(`New: [${newYForces.join(", ")}]`);

  // New mapping should preserve more information
  const oldTotal = [...oldXForces, ...oldYForces].reduce((a, b) => a + b, 0);
  const newTotal = [...newXForces, ...newYForces].reduce((a, b) => a + b, 0);

  expect(newTotal).toBeGreaterThan(oldTotal); // New mapping should capture higher forces
});
