export const FRAMES = {
  ENERGY_KCAL_MESSAGE: "a",
  WORK_STROKE_LENGTH_MESSAGE: "b",
  POWER_MESSAGE: "c",
  STROKE_RATE_STROKE_COUNT_MESSAGE: "d",
  PACE_MESSAGE: "e",
  FORCE_MESSAGE: "f",
  FIRST_PART_FORCE_CURVE_MESSAGE: "x",
  SECOND_PART_FORCE_CURVE_MESSAGE: "y",
  THIRD_PART_FORCE_CURVE_MESSAGE: "z",
} as const;

export type FrameCode = (typeof FRAMES)[keyof typeof FRAMES];

// Index ranges are [start, end) for String.prototype.slice
export type IndexRange = readonly [start: number, end: number];

// Specs based on observed frames. Distances are cumulative meters.
// Units:
// - stroke_rate: spm (SmartRow encodes half-spm; parser multiplies by 2)
// - pace_*: seconds / 500m (mm:ss fields combined by parser)
// - watts_avg: 0.1 W resolution (parser divides by 10)
// - work: 0.1 J resolution (parser divides by 10)
// - stroke_length: cm
// - force: N; non-V3 only
// - force_data: 0-24 force samples
export const FRAME_SPECS = {
  a: {
    distance: [1, 6] as IndexRange,
    kcal: [6, 10] as IndexRange,
  },
  b: {
    distance: [1, 6] as IndexRange,
    // note: index 6 is unused in observed frames
    work: [7, 11] as IndexRange,
    stroke_length: [11, 14] as IndexRange,
  },
  c: {
    distance: [1, 6] as IndexRange,
    watts: [6, 9] as IndexRange,
    watts_avg: [9, 14] as IndexRange,
  },
  d: {
    distance: [1, 6] as IndexRange,
    stroke_rate: [6, 8] as IndexRange,
    // index 8 is a separator/placeholder
    total_strokes: [9, 13] as IndexRange,
  },
  e: {
    distance: [1, 6] as IndexRange,
    pace_min: [6, 7] as IndexRange,
    pace_sec: [7, 9] as IndexRange,
    avg_min: [9, 10] as IndexRange,
    avg_sec: [10, 12] as IndexRange,
  },
  f: {
    distance: [1, 6] as IndexRange,
    // index 6 is likely a flag; force present only non-V3
    force: [7, 11] as IndexRange,
  },
  xyz: {
    distance: [1, 6] as IndexRange,
    force_data: [6, 14] as IndexRange,
  },
} as const;

/**
 * Convert ASCII character to force value (0-51)
 * Characters: ! " # $ % & ' ( ) * + , - . / 0 1 2 3 4 5 6 7 8 9 : ; < = > ? @ A B C D E F G H I J K L M N O P Q R S T U V
 * ASCII:      33-86
 * Force values: 0-53 (where 0 = ASCII 33 '!', 53 = ASCII 86 'v')
 */
export const FORCE_VALUE_SPEC = {
  min: 33,
  max: 86,
  offset: 33,
};
