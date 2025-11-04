# SmartRow Force Curve Parsing

## Overview

This document describes the reverse engineering and implementation of SmartRow force curve parsing. SmartRow devices transmit force curve data through a sequence of three frame types (x/y/z) that represent the force profile of each rowing stroke.

## Background

SmartRow devices provide real-time force curve data that shows the force applied throughout each stroke. This data is transmitted as three sequential frames:

- **X frame**: First part of force curve (catch/early drive phase)
- **Y frame**: Second part of force curve (drive/finish phase)
- **Z frame**: Third part of force curve (recovery phase, typically padding)

## Frame Structure

### General Format

All force curve frames follow the standard SmartRow frame format:

```
[type][distance][data][checksum]
```

- **Type**: Single character (`x`, `y`, or `z`)
- **Distance**: 5-digit distance in meters (positions 1-5)
- **Data**: Force samples encoded as ASCII characters
- **Checksum**: 2-character hex checksum

### X Frame (First Part)

```
x[distance]![force_data][checksum]
```

- Always starts with `!` after the distance field
- Contains 7 force samples representing catch/early drive phase
- Example: `x00253!*.02233E5`

### Y Frame (Second Part)

```
y[distance][force_data][checksum]
```

- Contains 8 force samples representing drive/finish phase
- No leading `!` character
- Example: `y002533320.*$!D8`

### Z Frame (Third Part)

```
z[distance][padding][checksum]
```

- Usually contains padding (`!!!!!!!!`)
- Represents recovery phase where force is typically zero
- Example: `z00253!!!!!!!!7C`

## Character Encoding

**REVISED**: Analysis of new recording data revealed the character range extends beyond the original hypothesis.

Force values are encoded using ASCII characters 33-68, mapping to force values 0-35:

| ASCII | Char | Force Value | ASCII | Char | Force Value | ASCII | Char | Force Value |
| ----- | ---- | ----------- | ----- | ---- | ----------- | ----- | ---- | ----------- |
| 33    | `!`  | 0           | 45    | `-`  | 12          | 57    | `9`  | 24          |
| 34    | `"`  | 1           | 46    | `.`  | 13          | 58    | `:`  | 25          |
| 35    | `#`  | 2           | 47    | `/`  | 14          | 59    | `;`  | 26          |
| 36    | `$`  | 3           | 48    | `0`  | 15          | 60    | `<`  | 27          |
| 37    | `%`  | 4           | 49    | `1`  | 16          | 61    | `=`  | 28          |
| 38    | `&`  | 5           | 50    | `2`  | 17          | 62    | `>`  | 29          |
| 39    | `'`  | 6           | 51    | `3`  | 18          | 63    | `?`  | 30          |
| 40    | `(`  | 7           | 52    | `4`  | 19          | 64    | `@`  | 31          |
| 41    | `)`  | 8           | 53    | `5`  | 20          | 65    | `A`  | 32          |
| 42    | `*`  | 9           | 54    | `6`  | 21          | 66    | `B`  | 33          |
| 43    | `+`  | 10          | 55    | `7`  | 22          | 67    | `C`  | 34          |
| 44    | `,`  | 11          | 56    | `8`  | 23          | 68    | `D`  | 35          |

### Conversion Formula

```typescript
function charToForceValue(char: string): number {
  const ascii = char.charCodeAt(0);
  if (ascii >= 33 && ascii <= 68) {
    return ascii - 33; // Maps ! to 0, " to 1, ..., D to 35
  }
  return 0; // Default for invalid characters
}
```

**Note**: The original reverse engineering (ASCII 33-52, values 0-19) was incomplete and truncated high force values. The corrected mapping (ASCII 33-68, values 0-35) provides better force resolution and more realistic force curves.

## Stroke Sequence

A complete force curve consists of an x→y→z sequence:

1. **X frame received**: Parsing begins, stores frame data
2. **Y frame received**: Continues sequence if X frame exists
3. **Z frame received**: Completes sequence, generates force curve stroke

If any frame is missing or out of order, the sequence is discarded and parsing restarts.

## Data Structure

### ForceCurveSample

```typescript
interface ForceCurveSample {
  /** Force value (0-35 scale, needs calibration to actual force units) */
  force: number;
  /** Sample position within stroke (0-14, where 0=catch, 14=finish) */
  position: number;
}
```

### ForceCurveStroke

```typescript
interface ForceCurveStroke {
  /** Distance when stroke occurred (meters) */
  distance: number;
  /** Array of force samples for this stroke */
  samples: ForceCurveSample[];
  /** Whether this is a complete stroke (has all x/y/z frames) */
  isComplete: boolean;
  /** Timestamp of first frame in sequence */
  timestamp?: number;
}
```

## Implementation

### Parser Integration

Force curve parsing is integrated into the main `parseSmartRowEvent` function:

```typescript
// In SmartRowValues type
export type SmartRowValues = {
  // ... existing fields
  current_force_curve?: ForceCurveStroke;
  latest_force_curves: ForceCurveStroke[];
};
```

### State Management

A `ForceCurveState` class manages the x/y/z sequence assembly:

```typescript
class ForceCurveState {
  private currentSequence: {
    xFrame?: string;
    yFrame?: string;
    zFrame?: string;
    timestamp?: number;
  } = {};

  processFrame(frame: string, timestamp?: number): ForceCurveStroke | null {
    // Handles x/y/z sequence logic
  }
}
```

### Usage Example

```typescript
import { parseSmartRowEvent, INITIAL_VALUES } from "./parser";

let values = INITIAL_VALUES;

// Process frames in sequence
values = parseSmartRowEvent("x00253!*.02233E5", values, { nowMs: Date.now() });
values = parseSmartRowEvent("y002533320.*$!D8", values, { nowMs: Date.now() + 100 });
values = parseSmartRowEvent("z00253!!!!!!!!7C", values, { nowMs: Date.now() + 200 });

// Force curve is now available
if (values.current_force_curve) {
  console.log("Stroke at", values.current_force_curve.distance, "meters");
  console.log(
    "Force samples:",
    values.current_force_curve.samples.map((s) => s.force),
  );
}
```

## Stroke Characteristics

Based on analysis of real SmartRow data:

### Timing

- **Stroke frequency**: ~18-23 strokes per minute (2.6-3.2 seconds per stroke)
- **Distance per stroke**: 7-9 meters consistently

### Force Profile

- **Total samples**: 15 per stroke (7 from X + 8 from Y frame)
- **Peak force position**: Typically occurs around sample 5-6 (mid-drive phase)
- **Force range**: 0-19 scale (requires calibration for actual force units)
- **Typical pattern**: Gradual build-up → peak → gradual decline

### Example Force Curve

```
Sample positions: 0  1  2  3  4  5  6  7  8  9 10 11 12 13 14
Force values:     9 13 15 17 17 18 18 18 18 17 15 13  9  3  0
Phase:           [--- Catch/Drive ---][--- Drive/Finish ---]
```

## Calibration

The 0-19 force scale requires calibration to convert to actual force units (Newtons):

```typescript
function calibrateForceValues(
  rawForce: number,
  calibrationFactor: number = 1.0,
  offset: number = 0,
): number {
  return rawForce * calibrationFactor + offset;
}
```

**Note**: Calibration factors must be determined through correlation with known force measurements from the specific SmartRow device/firmware version.

## Stroke Metrics

Calculate useful metrics from force curve data:

```typescript
function calculateStrokeMetrics(stroke: ForceCurveStroke) {
  const forces = stroke.samples.map((s) => s.force);

  return {
    peakForce: Math.max(...forces),
    averageForce: forces.reduce((a, b) => a + b, 0) / forces.length,
    forceIntegral: forces.reduce((a, b) => a + b, 0), // Work approximation
    catchForce: forces[0] || 0,
    finishForce: forces[forces.length - 1] || 0,
    driveLength: forces.filter((f) => f > 0).length, // Active samples
    forceProfile: forces, // Raw curve for visualization
  };
}
```

## Visualization

Force curves can be visualized using the sample data:

```typescript
function visualizeForceCurve(stroke: ForceCurveStroke) {
  const forces = stroke.samples.map((s) => s.force);
  const maxForce = Math.max(...forces);

  // Create ASCII visualization or chart data
  // Sample positions represent stroke progression (0=catch, 14=finish)
  return forces.map((force, position) => ({
    x: position,
    y: force,
    normalized: force / maxForce,
  }));
}
```

## Error Handling

The parser handles various error conditions gracefully:

- **Incomplete sequences**: Missing x, y, or z frames are discarded
- **Out-of-order frames**: Sequences restart if frames arrive out of order
- **Invalid characters**: Non-ASCII 33-52 characters default to force value 0
- **Malformed frames**: Short or corrupted frames are ignored

## Testing

Comprehensive tests validate the force curve parsing:

- **Unit tests**: Character encoding, sequence assembly, state management
- **Integration tests**: Real SmartRow recording data (20 strokes, 1579+ assertions)
- **Pattern analysis**: Stroke timing, force characteristics, consistency validation

## Performance Considerations

- **Memory usage**: History limited to last 10 strokes to prevent unbounded growth
- **Processing overhead**: Minimal - only processes x/y/z frames, ignores others
- **State management**: Single global state instance (consider per-client in multi-user scenarios)

## Future Enhancements

1. **Calibration system**: Automatic calibration based on device/firmware version
2. **Advanced metrics**: Stroke efficiency, technique analysis, fatigue detection
3. **Real-time visualization**: Live force curve display during rowing
4. **Historical analysis**: Stroke-to-stroke comparison and trend analysis
5. **Export functionality**: Save force curve data for external analysis

## References

- [SmartRow Protocol Documentation](./smartrow_protocol.md)
- [Force Curve Analysis](./refs/smartrow-force-curve/)
- [Test Implementation](../src/tests/smartrow_force_curve_integration.test.ts)
- [Parser Source Code](../src/frontend/smartrow/parser.ts)
