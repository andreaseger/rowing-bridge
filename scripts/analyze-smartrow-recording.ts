#!/usr/bin/env bun

/**
 * SmartRow Recording Analysis Tool
 *
 * Analyzes SmartRow recordings to validate and potentially extend force curve reverse engineering.
 * This script can be run on any new recording to check for:
 * - Extended character ranges (higher force values)
 * - New patterns or frame structures
 * - Force curve characteristics and realism
 * - Comparison with existing knowledge
 *
 * Usage: bun scripts/analyze-smartrow-recording.ts <path-to-recording.json> [options]
 */

import { parseArgs } from "util";

interface AnalysisOptions {
  verbose: boolean;
  compareWith?: string;
  outputReport?: string;
  checkExtendedRange: boolean;
}

interface RecordingData {
  version: number;
  started_ms: number;
  stopped_ms: number;
  source: string;
  items: Array<{ t: number; d: string }>;
}

interface ForceCurveSequence {
  xFrame: string;
  yFrame: string;
  zFrame: string;
  timestamp?: number;
  distance: number;
}

interface AnalysisResult {
  recordingInfo: {
    filename: string;
    duration: number;
    totalFrames: number;
    sequences: number;
  };
  characterAnalysis: {
    range: { min: number; max: number; total: number };
    allChars: string[];
    frequencies: Array<[string, number]>;
    newChars: string[];
    extendedRange: boolean;
  };
  forceAnalysis: {
    avgPeakForce: number;
    avgPeakPosition: number;
    peakForceRange: [number, number];
    avgStrokeLength: number;
    strokeRate: number;
    typicalCurveShape: number[];
  };
  recommendations: string[];
  warnings: string[];
}

// Current known character mapping (will be extended if needed)
function charToForceValue(char: string, extendedRange = true): number {
  const ascii = char.charCodeAt(0);
  if (extendedRange && ascii >= 33 && ascii <= 68) {
    return ascii - 33; // Current known range: ! to D (0-35)
  } else if (!extendedRange && ascii >= 33 && ascii <= 52) {
    return ascii - 33; // Original range: ! to 4 (0-19)
  }
  return 0;
}

async function analyzeRecording(
  recordingPath: string,
  options: AnalysisOptions,
): Promise<AnalysisResult> {
  console.log(`🔍 Analyzing SmartRow recording: ${recordingPath}`);
  console.log(`📊 Options: ${JSON.stringify(options, null, 2)}\n`);

  // Load recording
  const recordingFile = Bun.file(recordingPath);
  const recordingData: RecordingData = (await recordingFile.json()) as RecordingData;

  const duration = recordingData.stopped_ms - recordingData.started_ms;
  console.log(`📁 Recording info:`);
  console.log(`   Duration: ${(duration / 1000).toFixed(1)}s`);
  console.log(`   Total items: ${recordingData.items.length}`);
  console.log(`   Source: ${recordingData.source}\n`);

  // Extract force curve sequences
  const sequences: ForceCurveSequence[] = [];
  let currentSequence: any = {};

  for (const item of recordingData.items) {
    const frame = item.d;
    if (!frame || frame.length < 1) continue;

    const frameType = frame[0];

    switch (frameType) {
      case "x":
        currentSequence = {
          x: frame,
          timestamp: item.t,
          distance: parseInt(frame.slice(1, 6), 10),
        };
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

  console.log(`🎯 Found ${sequences.length} complete force curve sequences\n`);

  // Character analysis
  const allChars = new Set<string>();
  const charFrequencies = new Map<string, number>();

  for (const seq of sequences) {
    if (!seq) continue;

    const xData = seq.xFrame.slice(7, -2); // Skip distance, !, checksum
    const yData = seq.yFrame.slice(6, -2); // Skip distance, checksum
    const zData = seq.zFrame.slice(6, -2); // Skip distance, checksum

    for (const char of xData + yData + zData) {
      allChars.add(char);
      charFrequencies.set(char, (charFrequencies.get(char) || 0) + 1);
    }
  }

  const asciiValues = Array.from(allChars)
    .map((char) => char.charCodeAt(0))
    .sort((a, b) => a - b);
  const minAscii = Math.min(...asciiValues);
  const maxAscii = Math.max(...asciiValues);
  const totalRange = maxAscii - minAscii + 1;

  console.log(`📊 Character Analysis:`);
  console.log(`   Range: ASCII ${minAscii}-${maxAscii} (${totalRange} values)`);
  console.log(`   Characters: ${Array.from(allChars).sort().join(" ")}`);

  // Check for extended range
  const KNOWN_MAX = 68; // 'D'
  const extendedRange = maxAscii > KNOWN_MAX;
  const newChars = Array.from(allChars).filter((char) => char.charCodeAt(0) > KNOWN_MAX);

  if (extendedRange) {
    console.log(`   🚨 EXTENDED RANGE DETECTED! New characters beyond 'D' (ASCII 68):`);
    newChars.forEach((char) => {
      console.log(
        `      '${char}' = ASCII ${char.charCodeAt(0)} = force value ${char.charCodeAt(0) - 33}`,
      );
    });
  } else {
    console.log(`   ✅ Within known range (ASCII 33-68)`);
  }

  // Force curve analysis
  console.log(`\n🏋️ Force Curve Analysis:`);

  const peakForces: number[] = [];
  const peakPositions: number[] = [];
  const strokeLengths: number[] = [];
  const strokeIntervals: number[] = [];

  for (let i = 0; i < sequences.length; i++) {
    const seq = sequences[i];
    if (!seq) continue;

    const xData = seq.xFrame.slice(7, -2);
    const yData = seq.yFrame.slice(6, -2);
    const zData = seq.zFrame.slice(6, -2);

    const xForces = Array.from(xData).map((char: string) => charToForceValue(char, true));
    const yForces = Array.from(yData).map((char: string) => charToForceValue(char, true));
    const zForces = Array.from(zData)
      .filter((c: string) => c !== "!")
      .map((char: string) => charToForceValue(char, true));

    const allForces = [...xForces, ...yForces, ...zForces];
    const peakForce = Math.max(...allForces);
    const peakPosition = allForces.indexOf(peakForce);

    peakForces.push(peakForce);
    peakPositions.push(peakPosition);
    strokeLengths.push(allForces.length);

    if (i > 0 && seq.timestamp) {
      const prevSeq = sequences[i - 1];
      if (prevSeq && prevSeq.timestamp) {
        strokeIntervals.push(seq.timestamp - prevSeq.timestamp);
      }
    }

    if (options.verbose && i < 5) {
      console.log(
        `   Stroke ${i + 1}: Peak ${peakForce} at pos ${peakPosition}/${allForces.length - 1}`,
      );
      console.log(`     Shape: [${allForces.join(", ")}]`);
    }
  }

  const avgPeakForce = peakForces.reduce((a, b) => a + b, 0) / peakForces.length;
  const avgPeakPosition = peakPositions.reduce((a, b) => a + b, 0) / peakPositions.length;
  const avgStrokeLength = strokeLengths.reduce((a, b) => a + b, 0) / strokeLengths.length;
  const avgStrokeInterval =
    strokeIntervals.length > 0
      ? strokeIntervals.reduce((a, b) => a + b, 0) / strokeIntervals.length
      : 0;
  const strokeRate = avgStrokeInterval > 0 ? 60000 / avgStrokeInterval : 0;

  console.log(
    `   Average peak force: ${avgPeakForce.toFixed(1)} (range: ${Math.min(...peakForces)}-${Math.max(...peakForces)})`,
  );
  console.log(`   Average peak position: ${avgPeakPosition.toFixed(1)}`);
  console.log(`   Average stroke length: ${avgStrokeLength.toFixed(1)} samples`);
  console.log(`   Average stroke rate: ${strokeRate.toFixed(1)} spm`);

  // Generate recommendations and warnings
  const recommendations: string[] = [];
  const warnings: string[] = [];

  if (extendedRange) {
    warnings.push(
      `Extended character range detected (ASCII ${maxAscii}). Update parser to handle range 33-${maxAscii}.`,
    );
    recommendations.push(`Test with even higher intensity to find maximum force range.`);
  }

  if (avgPeakForce > 30) {
    recommendations.push(
      `High peak forces detected (${avgPeakForce.toFixed(1)}). Consider testing upper limits.`,
    );
  }

  if (strokeRate > 30) {
    recommendations.push(
      `High stroke rate detected (${strokeRate.toFixed(1)} spm). Test sustained high rates.`,
    );
  }

  if (sequences.length < 10) {
    warnings.push(
      `Limited sequences (${sequences.length}). Longer recording recommended for better analysis.`,
    );
  }

  // Character frequency analysis
  if (options.verbose) {
    console.log(`\n📈 Character Frequencies:`);
    const sortedFreqs = Array.from(charFrequencies.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20); // Top 20

    sortedFreqs.forEach(([char, count]) => {
      const ascii = (char as string).charCodeAt(0);
      const force = charToForceValue(char as string, true);
      console.log(`   '${char}' (ASCII ${ascii}, force ${force}): ${count} times`);
    });
  }

  // Create typical curve shape from first few strokes
  const typicalCurveShape: number[] = [];
  const validSequences = sequences.filter((seq): seq is NonNullable<typeof seq> => seq != null);
  if (validSequences.length > 0) {
    const firstSeq = validSequences[0];
    if (!firstSeq) {
      // Skip processing if first sequence is invalid
      return {
        recordingInfo: {
          filename: recordingPath,
          duration: 0,
          totalFrames: recordingData.items.length,
          sequences: sequences.length,
        },
        characterAnalysis: {
          range: { min: 0, max: 0, total: 0 },
          allChars: [],
          frequencies: [],
          newChars: [],
          extendedRange: false,
        },
        forceAnalysis: {
          avgPeakForce: 0,
          avgPeakPosition: 0,
          peakForceRange: [0, 0],
          avgStrokeLength: 0,
          strokeRate: 0,
          typicalCurveShape: [],
        },
        recommendations: [],
        warnings: [],
      };
    }

    const xData = firstSeq.xFrame.slice(7, -2);
    const yData = firstSeq.yFrame.slice(6, -2);
    const zData = firstSeq.zFrame.slice(6, -2);

    const allForces = [
      ...Array.from(xData).map((char: string) => charToForceValue(char, true)),
      ...Array.from(yData).map((char: string) => charToForceValue(char, true)),
      ...Array.from(zData)
        .filter((c: string) => c !== "!")
        .map((char: string) => charToForceValue(char, true)),
    ];
    typicalCurveShape.push(...allForces);
  }

  return {
    recordingInfo: {
      filename: recordingPath.split("/").pop() || recordingPath,
      duration,
      totalFrames: recordingData.items.length,
      sequences: sequences.length,
    },
    characterAnalysis: {
      range: { min: minAscii, max: maxAscii, total: totalRange },
      allChars: Array.from(allChars).sort(),
      frequencies: Array.from(charFrequencies.entries()).sort((a, b) => b[1] - a[1]),
      newChars,
      extendedRange,
    },
    forceAnalysis: {
      avgPeakForce,
      avgPeakPosition,
      peakForceRange: [Math.min(...peakForces), Math.max(...peakForces)],
      avgStrokeLength,
      strokeRate,
      typicalCurveShape,
    },
    recommendations,
    warnings,
  };
}

async function compareWithExisting(newResult: AnalysisResult, existingPath: string): Promise<void> {
  console.log(`\n🔄 Comparing with existing recording: ${existingPath}`);

  try {
    const existingResult = await analyzeRecording(existingPath, {
      verbose: false,
      checkExtendedRange: true,
    });

    console.log(`📊 Comparison:`);
    console.log(
      `   Character range: ${existingResult.characterAnalysis.range.min}-${existingResult.characterAnalysis.range.max} → ${newResult.characterAnalysis.range.min}-${newResult.characterAnalysis.range.max}`,
    );
    console.log(
      `   Sequences: ${existingResult.recordingInfo.sequences} → ${newResult.recordingInfo.sequences}`,
    );
    console.log(
      `   Peak force range: ${existingResult.forceAnalysis.peakForceRange.join("-")} → ${newResult.forceAnalysis.peakForceRange.join("-")}`,
    );
    console.log(
      `   Stroke rate: ${existingResult.forceAnalysis.strokeRate.toFixed(1)} → ${newResult.forceAnalysis.strokeRate.toFixed(1)} spm`,
    );

    // Check for new characters
    const newChars = newResult.characterAnalysis.allChars.filter(
      (char) => !existingResult.characterAnalysis.allChars.includes(char),
    );

    if (newChars.length > 0) {
      console.log(`   🆕 New characters found: ${newChars.join(" ")}`);
    } else {
      console.log(`   ✅ No new characters found`);
    }
  } catch (error) {
    console.log(`   ❌ Failed to load existing recording: ${error}`);
  }
}

function generateReport(result: AnalysisResult, outputPath: string): void {
  const report = `# SmartRow Recording Analysis Report

## Recording Information
- **File**: ${result.recordingInfo.filename}
- **Duration**: ${(result.recordingInfo.duration / 1000).toFixed(1)}s
- **Total Frames**: ${result.recordingInfo.totalFrames}
- **Force Curve Sequences**: ${result.recordingInfo.sequences}

## Character Analysis
- **ASCII Range**: ${result.characterAnalysis.range.min}-${result.characterAnalysis.range.max} (${result.characterAnalysis.range.total} values)
- **Extended Range**: ${result.characterAnalysis.extendedRange ? "⚠️ YES" : "✅ NO"}
- **All Characters**: \`${result.characterAnalysis.allChars.join(" ")}\`

${
  result.characterAnalysis.newChars.length > 0
    ? `### New Characters Beyond Known Range
${result.characterAnalysis.newChars.map((char) => `- \`${char}\` (ASCII ${char.charCodeAt(0)}, force ${char.charCodeAt(0) - 33})`).join("\n")}
`
    : ""
}

## Force Curve Analysis
- **Average Peak Force**: ${result.forceAnalysis.avgPeakForce.toFixed(1)} (range: ${result.forceAnalysis.peakForceRange.join("-")})
- **Average Peak Position**: ${result.forceAnalysis.avgPeakPosition.toFixed(1)}
- **Average Stroke Length**: ${result.forceAnalysis.avgStrokeLength.toFixed(1)} samples
- **Stroke Rate**: ${result.forceAnalysis.strokeRate.toFixed(1)} spm

### Typical Force Curve Shape
\`\`\`
[${result.forceAnalysis.typicalCurveShape.join(", ")}]
\`\`\`

## Character Frequencies (Top 20)
${result.characterAnalysis.frequencies
  .slice(0, 20)
  .map(
    ([char, count]) =>
      `- \`${char}\` (ASCII ${char.charCodeAt(0)}, force ${char.charCodeAt(0) - 33}): ${count} times`,
  )
  .join("\n")}

${
  result.warnings.length > 0
    ? `## ⚠️ Warnings
${result.warnings.map((w) => `- ${w}`).join("\n")}
`
    : ""
}

${
  result.recommendations.length > 0
    ? `## 💡 Recommendations
${result.recommendations.map((r) => `- ${r}`).join("\n")}
`
    : ""
}

---
*Generated by SmartRow Recording Analysis Tool*
`;

  Bun.write(outputPath, report);
  console.log(`\n📄 Report saved to: ${outputPath}`);
}

function printSummary(result: AnalysisResult): void {
  console.log(`\n📋 ANALYSIS SUMMARY`);
  console.log(`===================`);
  console.log(`📁 ${result.recordingInfo.filename}`);
  console.log(
    `⏱️  ${(result.recordingInfo.duration / 1000).toFixed(1)}s, ${result.recordingInfo.sequences} strokes`,
  );
  console.log(
    `🔤 ASCII ${result.characterAnalysis.range.min}-${result.characterAnalysis.range.max} (${result.characterAnalysis.range.total} values)`,
  );
  console.log(
    `🏋️ Peak force: ${result.forceAnalysis.avgPeakForce.toFixed(1)} (${result.forceAnalysis.peakForceRange.join("-")})`,
  );
  console.log(`🚣 ${result.forceAnalysis.strokeRate.toFixed(1)} spm`);

  if (result.characterAnalysis.extendedRange) {
    console.log(`🚨 EXTENDED RANGE: ${result.characterAnalysis.newChars.length} new characters!`);
  } else {
    console.log(`✅ Within known range`);
  }

  if (result.warnings.length > 0) {
    console.log(`⚠️  ${result.warnings.length} warnings`);
  }

  if (result.recommendations.length > 0) {
    console.log(`💡 ${result.recommendations.length} recommendations`);
  }
}

// Main function
async function main() {
  const { values, positionals } = parseArgs({
    args: Bun.argv.slice(2),
    options: {
      verbose: { type: "boolean", short: "v", default: false },
      compare: { type: "string", short: "c" },
      output: { type: "string", short: "o" },
      "extended-range": { type: "boolean", default: true },
      help: { type: "boolean", short: "h", default: false },
    },
    allowPositionals: true,
  });

  if (values.help || positionals.length === 0) {
    console.log(`
SmartRow Recording Analysis Tool

Usage: bun scripts/analyze-smartrow-recording.ts <recording.json> [options]

Options:
  -v, --verbose           Show detailed analysis output
  -c, --compare <file>    Compare with existing recording
  -o, --output <file>     Save analysis report to markdown file
  --extended-range        Check for characters beyond known range (default: true)
  -h, --help             Show this help message

Examples:
  bun scripts/analyze-smartrow-recording.ts src/tests/recordings/new-recording.json
  bun scripts/analyze-smartrow-recording.ts recording.json -v -o report.md
  bun scripts/analyze-smartrow-recording.ts new.json -c old.json
`);
    process.exit(0);
  }

  const recordingPath = positionals[0];
  if (!recordingPath) {
    console.error("Error: No recording file path provided");
    process.exit(1);
  }

  const options: AnalysisOptions = {
    verbose: values.verbose || false,
    compareWith: values.compare,
    outputReport: values.output,
    checkExtendedRange: values["extended-range"] || true,
  };

  try {
    const result = await analyzeRecording(recordingPath, options);

    if (options.compareWith) {
      await compareWithExisting(result, options.compareWith);
    }

    if (options.outputReport) {
      generateReport(result, options.outputReport);
    }

    printSummary(result);

    if (result.characterAnalysis.extendedRange) {
      console.log(`\n🎯 NEXT STEPS:`);
      console.log(
        `   1. Update parser character range to ASCII 33-${result.characterAnalysis.range.max}`,
      );
      console.log(`   2. Update force value range to 0-${result.characterAnalysis.range.max - 33}`);
      console.log(`   3. Run tests to ensure compatibility`);
      console.log(`   4. Try rowing at even higher intensity to find maximum range`);
      process.exit(1); // Exit with error code to indicate action needed
    }
  } catch (error) {
    console.error(`❌ Analysis failed: ${error}`);
    process.exit(1);
  }
}

main();
