/**
 * SmartRow Force Curve Parser
 *
 * Based on reverse engineering analysis of recorded force curve data.
 *
 * Key findings:
 * - Uses ASCII characters 33-76 (! through L) as 44-value encoding
 * - X frame: 7 force samples (catch/early drive)
 * - Y frame: 8 force samples (drive/finish)
 * - Z frame: Usually padding (!!!!!!!!), recovery phase
 */

export interface ForceCurveSample {
  /** Force value (0-43 scale, needs calibration to actual force units) */
  force: number;
  /** Sample position within stroke (0-14, where 0=catch, 14=finish) */
  position: number;
}

export interface ForceCurveStroke {
  /** Distance when stroke occurred (meters) */
  distance: number;
  /** Array of force samples for this stroke */
  samples: ForceCurveSample[];
  /** Whether this is a complete stroke (has all x/y/z frames) */
  isComplete: boolean;
  /** Timestamp of first frame in sequence */
  timestamp?: number;
}

/**
 * Convert ASCII character to force value (0-43)
 * Characters: ! " # $ % & ' ( ) * + , - . / 0 1 2 3 4 5 6 7 8 9 : ; < = > ? @ A B C D E F G H I J K L
 * ASCII:      33-76
 */
function charToForceValue(char: string): number {
  const ascii = char.charCodeAt(0);
  if (ascii >= 33 && ascii <= 76) {
    return ascii - 33; // Maps ! to 0, " to 1, ..., L to 43
  }
  return 0; // Default to 0 for invalid characters
}

/**
 * Parse force curve data from x/y/z frame sequence
 */
export function parseForceCurveSequence(
  xFrame: string,
  yFrame: string,
  zFrame: string,
  timestamp?: number,
): ForceCurveStroke {
  if (!xFrame || !yFrame || !zFrame) {
    throw new Error("Invalid frame data: frames cannot be empty");
  }

  // Reassign to ensure TypeScript knows they're not undefined
  const safeXFrame = xFrame;
  const safeYFrame = yFrame;
  const safeZFrame = zFrame;

  const samples: ForceCurveSample[] = [];

  // Extract distance from any frame (they should match)
  const distance = parseInt(safeXFrame.slice(1, 6), 10);

  // Parse X frame (positions 0-6: catch/early drive)
  const xData = safeXFrame.slice(7, -2); // Skip distance, initial !, and checksum
  for (let i = 0; i < xData.length; i++) {
    const char = xData[i];
    if (char) {
      samples.push({
        force: charToForceValue(char),
        position: i,
      });
    }
  }

  // Parse Y frame (positions 7-14: drive/finish)
  const yData = safeYFrame.slice(6, -2); // Skip distance and checksum
  for (let i = 0; i < yData.length; i++) {
    const char = yData[i];
    if (char) {
      samples.push({
        force: charToForceValue(char),
        position: 7 + i,
      });
    }
  }

  // Z frame is typically padding, but check for non-! characters
  const zData = safeZFrame.slice(6, -2);
  for (let i = 0; i < zData.length; i++) {
    const char = zData[i];
    if (char && char !== "!") {
      samples.push({
        force: charToForceValue(char),
        position: 15 + i,
      });
    }
  }

  return {
    distance,
    samples,
    isComplete: zData.includes("!!!!"), // Has padding marker
    timestamp,
  };
}

/**
 * Extract and parse all force curve strokes from recording data
 */
export function parseAllForceCurves(recordingItems: any[]): ForceCurveStroke[] {
  const strokes: ForceCurveStroke[] = [];
  let currentSequence: {
    xFrame?: string;
    yFrame?: string;
    zFrame?: string;
    timestamp?: number;
  } = {};

  for (const item of recordingItems) {
    const frame = item.d;
    if (!frame || frame.length < 1) continue;

    const frameType = frame[0];

    switch (frameType) {
      case "x":
        // Start new sequence
        currentSequence = {
          xFrame: frame,
          timestamp: item.t,
        };
        break;

      case "y":
        if (currentSequence.xFrame) {
          currentSequence.yFrame = frame;
        }
        break;

      case "z":
        if (currentSequence.xFrame && currentSequence.yFrame) {
          currentSequence.zFrame = frame;

          // Parse complete sequence
          const stroke = parseForceCurveSequence(
            currentSequence.xFrame!,
            currentSequence.yFrame!,
            currentSequence.zFrame!,
            currentSequence.timestamp,
          );

          strokes.push(stroke);
          currentSequence = {};
        }
        break;
    }
  }

  return strokes;
}

/**
 * Calculate stroke metrics from force curve
 */
export function calculateStrokeMetrics(stroke: ForceCurveStroke) {
  const forces = stroke.samples.map((s) => s.force);

  return {
    peakForce: Math.max(...forces),
    averageForce: forces.reduce((a, b) => a + b, 0) / forces.length,
    forceIntegral: forces.reduce((a, b) => a + b, 0), // Approximation of work
    catchForce: forces[0] || 0,
    finishForce: forces[forces.length - 1] || 0,
    driveLength: forces.filter((f) => f > 0).length, // Samples with force > 0
    forceProfile: forces, // Raw force curve
  };
}

/**
 * Validate force curve frame checksums
 * TODO: Implement actual checksum algorithm once discovered
 */
export function validateForceCurveChecksum(frame: string): boolean {
  const checksum = frame.slice(-2);
  return /^[0-9A-Fa-f]{2}$/i.test(checksum);
}

/**
 * Convert force values to estimated actual force units
 * This requires calibration data from known force measurements
 */
export function calibrateForceValues(
  rawForce: number,
  calibrationFactor: number = 1.0,
  offset: number = 0,
): number {
  return rawForce * calibrationFactor + offset;
}

/**
 * Analyze force curve quality and detect anomalies
 */
export function analyzeForceCurveQuality(stroke: ForceCurveStroke) {
  const forces = stroke.samples.map((s) => s.force);
  const nonZeroForces = forces.filter((f) => f > 0);

  return {
    isValid: stroke.isComplete && forces.length >= 10,
    hasForce: nonZeroForces.length > 0,
    forceRatio: nonZeroForces.length / forces.length,
    smoothness: calculateSmoothness(forces),
    peakPosition: forces.indexOf(Math.max(...forces)),
    warnings: [] as string[],
  };
}

function calculateSmoothness(forces: number[]): number {
  if (forces.length < 2) return 1.0;

  let totalVariation = 0;
  for (let i = 1; i < forces.length; i++) {
    const currentForce = forces[i];
    const previousForce = forces[i - 1];
    if (currentForce !== undefined && previousForce !== undefined) {
      totalVariation += Math.abs(currentForce - previousForce);
    }
  }

  const maxForce = Math.max(...forces);
  return maxForce > 0 ? 1.0 - totalVariation / (maxForce * forces.length) : 1.0;
}
