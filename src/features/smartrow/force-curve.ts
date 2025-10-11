import { FRAMES, FORCE_VALUE_SPEC, type IndexRange, FRAME_SPECS } from "./frames";

export interface ForceCurveSample {
  force: number;
  position: number;
}

export interface ForceCurveStroke {
  /** Distance when stroke occurred (meters) */
  distance: number;
  samples: ForceCurveSample[];
  isComplete: boolean;
  timestamp?: number;
}

export function charToForceValue(char: string): number {
  const ascii = char.charCodeAt(0);
  if (ascii >= FORCE_VALUE_SPEC.min && ascii <= FORCE_VALUE_SPEC.max) {
    return ascii - FORCE_VALUE_SPEC.offset; // Maps ! to 0, " to 1, ..., v to 53
  } else {
    console.warn(`Outside discovered range: ${char} (${ascii})`);
    return 0; // Default to 0 for invalid characters
  }
}

function parseXyzFrame(
  frame: string,
  range: IndexRange,
  samples: ForceCurveSample[],
  offset: number,
): void {
  const data = frame.slice(range[0], range[1]);
  for (let i = 0; i < data.length; i++) {
    const char = data[i];
    if (char) {
      samples.push({
        force: charToForceValue(char),
        position: i + offset,
      });
    }
  }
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
  const samples: ForceCurveSample[] = [];

  // Extract distance from any frame (they should match)
  const distance = parseInt(xFrame.slice(FRAME_SPECS.xyz.distance[0], FRAME_SPECS.xyz.distance[1]));

  parseXyzFrame(xFrame, FRAME_SPECS.xyz.force_data, samples, 0);
  parseXyzFrame(yFrame, FRAME_SPECS.xyz.force_data, samples, 8);
  parseXyzFrame(zFrame, FRAME_SPECS.xyz.force_data, samples, 16);

  const isComplete = !!(xFrame && yFrame && zFrame);

  return {
    distance,
    samples,
    isComplete: isComplete,
    timestamp,
  };
}

/**
 * Force curve state manager for tracking x/y/z sequences
 */
class ForceCurveState {
  private currentSequence: {
    xFrame?: string;
    yFrame?: string;
    zFrame?: string;
    timestamp?: number;
  } = {};

  processFrame(frame: string, timestamp?: number): ForceCurveStroke | null {
    const frameType = frame[0];

    switch (frameType) {
      case FRAMES.FIRST_PART_FORCE_CURVE_MESSAGE:
        // Start new sequence
        this.currentSequence = {
          xFrame: frame,
          timestamp,
        };
        return null;

      case FRAMES.SECOND_PART_FORCE_CURVE_MESSAGE:
        if (this.currentSequence.xFrame) {
          this.currentSequence.yFrame = frame;
        }
        return null;

      case FRAMES.THIRD_PART_FORCE_CURVE_MESSAGE:
        if (this.currentSequence.xFrame && this.currentSequence.yFrame) {
          this.currentSequence.zFrame = frame;

          // Parse complete sequence
          const stroke = parseForceCurveSequence(
            this.currentSequence.xFrame,
            this.currentSequence.yFrame,
            this.currentSequence.zFrame,
            this.currentSequence.timestamp,
          );

          this.currentSequence = {};
          return stroke;
        }
        return null;
    }

    return null;
  }
}

export const forceCurveState = new ForceCurveState();
