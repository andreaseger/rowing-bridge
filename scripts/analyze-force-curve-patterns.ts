#!/usr/bin/env bun

import { readFileSync } from "fs";

import { FRAMES } from "../src/features/smartrow/frames";

interface FrameData {
  t: number; // timestamp
  d: string; // frame data
}

interface FrameInfo {
  timestamp: number;
  frameType: string;
  distance?: number;
  frameData: string;
}

interface FrameSequence {
  x?: FrameInfo;
  y?: FrameInfo;
  z?: FrameInfo;
  startTime: number;
  endTime: number;
  distanceRange: { min: number; max: number };
  hasF?: boolean;
  fFrame?: FrameInfo;
}

interface AnalysisResult {
  totalFrames: number;
  frameCounts: Record<string, number>;
  sequences: FrameSequence[];
  distanceGaps: number[];
  timingGaps: number[];
  fFrameRelationships: {
    beforeX: number;
    duringXYZ: number;
    afterZ: number;
    noRelation: number;
  };
  distancePatterns: {
    withinSequenceVariation: number[];
    betweenSequenceGaps: number[];
  };
  recommendations: string[];
}

/**
 * Extract distance from frame data
 */
function extractDistance(frameData: string): number | null {
  const distanceStr = frameData.slice(1, 6);
  const distance = parseInt(distanceStr, 10);
  return isNaN(distance) ? null : distance;
}

/**
 * Load and parse the JSON data
 */
function loadData(filePath: string): FrameData[] {
  try {
    const rawData = readFileSync(filePath, "utf-8");
    const jsonData = JSON.parse(rawData);
    return jsonData.items as FrameData[];
  } catch (error) {
    console.error(`Error loading data from ${filePath}:`, error);
    return [];
  }
}

/**
 * Classify frames and extract metadata
 */
function classifyFrames(data: FrameData[]): FrameInfo[] {
  const frames: FrameInfo[] = [];

  for (const item of data) {
    const frameData = item.d;
    if (!frameData || frameData.length < 1) continue;

    const frameType = frameData[0];
    if (!frameType) continue;
    const distance = extractDistance(frameData);

    frames.push({
      timestamp: item.t,
      frameType,
      distance: distance ?? undefined,
      frameData,
    });
  }

  return frames;
}

/**
 * Analyze frame sequences and patterns
 */
function analyzeFramePatterns(frames: FrameInfo[]): AnalysisResult {
  const result: AnalysisResult = {
    totalFrames: frames.length,
    frameCounts: {},
    sequences: [],
    distanceGaps: [],
    timingGaps: [],
    fFrameRelationships: {
      beforeX: 0,
      duringXYZ: 0,
      afterZ: 0,
      noRelation: 0,
    },
    distancePatterns: {
      withinSequenceVariation: [],
      betweenSequenceGaps: [],
    },
    recommendations: [],
  };

  // Count frame types
  for (const frame of frames) {
    result.frameCounts[frame.frameType] = (result.frameCounts[frame.frameType] || 0) + 1;
  }

  // Track current sequence state
  let currentSequence: Partial<FrameSequence> = {};
  let lastSequenceEndTime = 0;
  let lastSequenceDistance = 0;

  // Find all f frames for relationship analysis
  const fFrames = frames.filter((f) => f.frameType === FRAMES.FORCE_MESSAGE);

  for (let i = 0; i < frames.length; i++) {
    const frame = frames[i];
    if (!frame) continue;

    const frameType = frame.frameType;

    // Handle force curve frames
    if (
      [
        FRAMES.FIRST_PART_FORCE_CURVE_MESSAGE,
        FRAMES.SECOND_PART_FORCE_CURVE_MESSAGE,
        FRAMES.THIRD_PART_FORCE_CURVE_MESSAGE,
      ].includes(frameType as any)
    ) {
      if (frameType === FRAMES.FIRST_PART_FORCE_CURVE_MESSAGE) {
        // Start new sequence
        currentSequence = {
          x: frame,
          startTime: frame.timestamp,
          distanceRange: { min: frame.distance ?? 0, max: frame.distance ?? 0 },
        };
      } else if (frameType === FRAMES.SECOND_PART_FORCE_CURVE_MESSAGE) {
        if (currentSequence.x && currentSequence.distanceRange) {
          currentSequence.y = frame;
          currentSequence.distanceRange.max = Math.max(
            currentSequence.distanceRange.max,
            frame.distance ?? 0,
          );
        }
      } else if (frameType === FRAMES.THIRD_PART_FORCE_CURVE_MESSAGE) {
        if (currentSequence.x && currentSequence.y && currentSequence.distanceRange) {
          currentSequence.z = frame;
          currentSequence.distanceRange.max = Math.max(
            currentSequence.distanceRange.max,
            frame.distance ?? 0,
          );
          currentSequence.endTime = frame.timestamp;

          // Check for f frame relationships
          const sequenceMidTime = (currentSequence.startTime! + currentSequence.endTime) / 2;
          const fFrame = fFrames.find(
            (f) => Math.abs(f.timestamp - sequenceMidTime) < 100, // Within 100ms
          );

          if (fFrame) {
            currentSequence.hasF = true;
            currentSequence.fFrame = fFrame;

            const timeDiff = fFrame.timestamp - currentSequence.startTime!;
            if (timeDiff < 0) {
              result.fFrameRelationships.beforeX++;
            } else if (timeDiff <= currentSequence.endTime! - currentSequence.startTime!) {
              result.fFrameRelationships.duringXYZ++;
            } else {
              result.fFrameRelationships.afterZ++;
            }
          } else {
            result.fFrameRelationships.noRelation++;
          }

          // Calculate distance variation within sequence
          const distances = [
            currentSequence.x!.distance,
            currentSequence.y!.distance,
            currentSequence.z!.distance,
          ].filter((d) => d !== null) as number[];
          if (distances.length > 1) {
            const variation = Math.max(...distances) - Math.min(...distances);
            result.distancePatterns.withinSequenceVariation.push(variation);
          }

          // Record completed sequence
          result.sequences.push(currentSequence as FrameSequence);

          // Calculate gap to next sequence
          if (lastSequenceDistance > 0) {
            const gap = (currentSequence.x!.distance || 0) - lastSequenceDistance;
            if (gap > 0) {
              result.distancePatterns.betweenSequenceGaps.push(gap);
            }
          }

          // Calculate timing gap
          if (lastSequenceEndTime > 0) {
            const timingGap = currentSequence.startTime! - lastSequenceEndTime;
            if (timingGap > 0) {
              result.timingGaps.push(timingGap);
            }
          }

          lastSequenceEndTime = currentSequence.endTime;
          lastSequenceDistance = currentSequence.x!.distance || 0;
          currentSequence = {};
        }
      }
    }
  }

  return result;
}

/**
 * Generate insights and recommendations
 */
function generateInsights(analysis: AnalysisResult): void {
  console.log("=== SmartRow Force Curve Analysis ===\n");

  console.log("Frame Type Distribution:");
  for (const [type, count] of Object.entries(analysis.frameCounts)) {
    console.log(`  ${type}: ${count} frames`);
  }
  console.log();

  console.log(`Total Sequences Found: ${analysis.sequences.length}`);
  console.log(`Incomplete Sequences: ${analysis.sequences.filter((s) => !s.z).length}`);
  console.log(`Complete Sequences: ${analysis.sequences.filter((s) => s.z).length}`);
  console.log();

  // Distance analysis
  const withinSeqVariations = analysis.distancePatterns.withinSequenceVariation;
  const betweenSeqGaps = analysis.distancePatterns.betweenSequenceGaps;

  if (withinSeqVariations.length > 0) {
    const avgWithinVariation =
      withinSeqVariations.reduce((a, b) => a + b, 0) / withinSeqVariations.length;
    const maxWithinVariation = Math.max(...withinSeqVariations);
    console.log(`Distance Variation Within Sequences:`);
    console.log(`  Average: ${avgWithinVariation.toFixed(2)} meters`);
    console.log(`  Maximum: ${maxWithinVariation} meters`);
    console.log(`  All ≤ 1m: ${withinSeqVariations.every((v) => v <= 1)}`);
  }

  if (betweenSeqGaps.length > 0) {
    const avgGap = betweenSeqGaps.reduce((a, b) => a + b, 0) / betweenSeqGaps.length;
    const minGap = Math.min(...betweenSeqGaps);
    console.log(`\nDistance Gaps Between Sequences:`);
    console.log(`  Average: ${avgGap.toFixed(2)} meters`);
    console.log(`  Minimum: ${minGap} meters`);
    console.log(`  All ≥ 5m: ${betweenSeqGaps.every((g) => g >= 5)}`);
  }

  // Timing analysis
  if (analysis.timingGaps.length > 0) {
    const avgTimingGap =
      analysis.timingGaps.reduce((a, b) => a + b, 0) / analysis.timingGaps.length;
    console.log(`\nTiming Gaps Between Sequences:`);
    console.log(`  Average: ${avgTimingGap.toFixed(0)} ms`);
  }

  // F frame relationships
  console.log(`\nF Frame Relationships:`);
  const totalF = Object.values(analysis.fFrameRelationships).reduce((a, b) => a + b, 0);
  if (totalF > 0) {
    console.log(
      `  Before X: ${analysis.fFrameRelationships.beforeX} (${((analysis.fFrameRelationships.beforeX / totalF) * 100).toFixed(1)}%)`,
    );
    console.log(
      `  During XYZ: ${analysis.fFrameRelationships.duringXYZ} (${((analysis.fFrameRelationships.duringXYZ / totalF) * 100).toFixed(1)}%)`,
    );
    console.log(
      `  After Z: ${analysis.fFrameRelationships.afterZ} (${((analysis.fFrameRelationships.afterZ / totalF) * 100).toFixed(1)}%)`,
    );
    console.log(
      `  No Relation: ${analysis.fFrameRelationships.noRelation} (${((analysis.fFrameRelationships.noRelation / totalF) * 100).toFixed(1)}%)`,
    );
  }

  // Generate recommendations
  console.log(`\n=== Recommendations ===`);

  const completeSequences = analysis.sequences.filter((s) => s.z).length;
  const totalSequences = analysis.sequences.length;
  const completionRate = totalSequences > 0 ? (completeSequences / totalSequences) * 100 : 0;

  if (completionRate > 95) {
    console.log("✅ Current algorithm (x->y->z order) is highly reliable");
    console.log(`   ${completionRate.toFixed(1)}% of sequences complete the expected pattern`);
  } else if (completionRate > 80) {
    console.log("⚠️  Current algorithm mostly reliable but some edge cases");
    console.log(`   ${completionRate.toFixed(1)}% completion rate`);
  } else {
    console.log("❌ Current algorithm may be unreliable");
    console.log(`   Only ${completionRate.toFixed(1)}% completion rate`);
  }

  if (withinSeqVariations.length > 0) {
    const perfectVariations = withinSeqVariations.filter((v) => v <= 1).length;
    const imperfectVariations = withinSeqVariations.filter((v) => v > 1).length;

    console.log(`\nDistance Consistency Analysis:`);
    console.log(
      `  Sequences with ≤1m variation: ${perfectVariations}/${withinSeqVariations.length} (${((perfectVariations / withinSeqVariations.length) * 100).toFixed(1)}%)`,
    );
    console.log(
      `  Sequences with >1m variation: ${imperfectVariations}/${withinSeqVariations.length} (${((imperfectVariations / withinSeqVariations.length) * 100).toFixed(1)}%)`,
    );

    if (imperfectVariations > 0) {
      console.log(`\nInvestigating sequences with >1m distance variation:`);

      const problematicSequences = analysis.sequences.filter((seq) => {
        const distances = [seq.x?.distance, seq.y?.distance, seq.z?.distance].filter(
          (d): d is number => d !== null && d !== undefined,
        );
        return distances.length > 1 && Math.max(...distances) - Math.min(...distances) > 1;
      });

      for (const seq of problematicSequences.slice(0, 5)) {
        // Show first 5 examples
        const distances = [seq.x?.distance, seq.y?.distance, seq.z?.distance].filter(
          (d): d is number => d !== undefined,
        );
        if (distances.length > 1) {
          console.log(
            `  Sequence at ~${seq.startTime}ms: distances [${distances.join(", ")}]m, variation: ${Math.max(...distances) - Math.min(...distances)}m`,
          );
        }
      }

      if (problematicSequences.length > 5) {
        console.log(`  ... and ${problematicSequences.length - 5} more`);
      }
    }
  }

  if (betweenSeqGaps.length > 0 && betweenSeqGaps.every((g) => g >= 5)) {
    console.log("✅ Clear distance gaps between sequences");
    console.log("   All gaps ≥5m as expected");
  }

  if (analysis.fFrameRelationships.duringXYZ > analysis.fFrameRelationships.noRelation) {
    console.log("✅ F frames reliably occur during XYZ sequences");
  } else if (analysis.fFrameRelationships.noRelation === totalF) {
    console.log("ℹ️  No temporal correlation found between F frames and XYZ sequences");
    console.log("   This suggests F frames may serve a different purpose or use different timing");
  }

  // Alternative algorithm suggestions
  if (withinSeqVariations.some((v) => v > 1)) {
    console.log("\n⚠️  Consider distance-based grouping as backup:");
    console.log("   - Group frames by distance proximity (±1m)");
    console.log("   - Fall back to current algorithm if distance grouping fails");
  }

  if (analysis.fFrameRelationships.noRelation === totalF) {
    console.log("\nℹ️  Consider investigating F frame purpose:");
    console.log("   - F frames may represent peak force values");
    console.log("   - They might be transmitted independently of force curve sequences");
  }

  console.log("\n=== Summary ===");
  console.log(`Analyzed ${analysis.totalFrames} frames`);
  console.log(`Found ${analysis.sequences.length} potential sequences`);
  console.log(
    `Current parsing algorithm reliability: ${completionRate > 90 ? "HIGH" : completionRate > 70 ? "MEDIUM" : "LOW"}`,
  );

  if (withinSeqVariations.some((v) => v > 1)) {
    const problematicRate =
      (withinSeqVariations.filter((v) => v > 1).length / withinSeqVariations.length) * 100;
    console.log(`Distance consistency issues: ${problematicRate.toFixed(1)}% of sequences`);
  }
}

/**
 * Main execution
 */
async function main() {
  // Get file path from command line argument
  const args = process.argv.slice(2);
  const filePath = args[0];

  if (!filePath) {
    console.error("Usage: bun scripts/analyze-force-curve-patterns.ts <recording-file-path>");
    console.error(
      "Example: bun scripts/analyze-force-curve-patterns.ts src/tests/recordings/smartrow-raw-2025-10-01T18-51-45-863Z.json",
    );
    process.exit(1);
  }

  console.log(`Loading data from: ${filePath}`);
  const rawData = loadData(filePath);

  if (rawData.length === 0) {
    console.error("No data loaded!");
    return;
  }

  console.log(`Loaded ${rawData.length} data points`);

  const frames = classifyFrames(rawData);
  console.log(`Classified ${frames.length} frames`);

  const analysis = analyzeFramePatterns(frames);
  generateInsights(analysis);
}

// Run the analysis
main().catch(console.error);
