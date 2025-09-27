# SmartRow Force Curve API Reference

## Overview

This document provides a complete API reference for the SmartRow force curve parsing functionality.

## Types

### ForceCurveSample

Represents a single force measurement within a stroke.

```typescript
interface ForceCurveSample {
  /** Force value (0-19 scale, needs calibration to actual force units) */
  force: number;
  /** Sample position within stroke (0-14, where 0=catch, 14=finish) */
  position: number;
}
```

**Properties:**

- `force`: Raw force value from 0-19 scale
- `position`: Sequential position in stroke (0=catch, 14=finish)

### ForceCurveStroke

Represents a complete stroke's force curve data.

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

**Properties:**

- `distance`: Cumulative distance in meters when stroke occurred
- `samples`: Array of 15 force samples (7 from X + 8 from Y frame)
- `isComplete`: `true` if all x/y/z frames were received
- `timestamp`: Optional timestamp of X frame (sequence start)

### SmartRowValues (Extended)

The main SmartRow data structure now includes force curve fields:

```typescript
type SmartRowValues = {
  // ... existing fields (stroke_rate, watts, etc.)

  /** Current/latest completed force curve stroke */
  current_force_curve?: ForceCurveStroke;
  /** History of last 10 force curve strokes */
  latest_force_curves: ForceCurveStroke[];
};
```

**New Properties:**

- `current_force_curve`: Most recently completed stroke, undefined if none
- `latest_force_curves`: Rolling history of up to 10 recent strokes

## Functions

### parseForceCurveSequence

Parses a complete x/y/z frame sequence into a force curve stroke.

```typescript
function parseForceCurveSequence(
  xFrame: string,
  yFrame: string,
  zFrame: string,
  timestamp?: number,
): ForceCurveStroke;
```

**Parameters:**

- `xFrame`: X frame string (e.g., `"x00253!*.02233E5"`)
- `yFrame`: Y frame string (e.g., `"y002533320.*$!D8"`)
- `zFrame`: Z frame string (e.g., `"z00253!!!!!!!!7C"`)
- `timestamp`: Optional timestamp for the stroke

**Returns:** Complete `ForceCurveStroke` object

**Example:**

```typescript
const stroke = parseForceCurveSequence(
  "x00253!*.02233E5",
  "y002533320.*$!D8",
  "z00253!!!!!!!!7C",
  Date.now(),
);
console.log(stroke.samples.length); // 15
console.log(stroke.distance); // 253
```

### parseSmartRowEvent (Enhanced)

The main parsing function now handles force curve frames automatically.

```typescript
function parseSmartRowEvent(
  rawEvent: string,
  current: SmartRowValues,
  options?: { halted?: boolean; startMs?: number; nowMs?: number },
): SmartRowValues;
```

**Force Curve Behavior:**

- Automatically detects x/y/z frames
- Maintains internal sequence state
- Updates `current_force_curve` and `latest_force_curves` when complete
- Returns updated `SmartRowValues` with force curve data

**Example:**

```typescript
let values = INITIAL_VALUES;

// Process x frame - no force curve yet
values = parseSmartRowEvent("x00253!*.02233E5", values, { nowMs: Date.now() });
console.log(values.current_force_curve); // undefined

// Process y frame - still no force curve
values = parseSmartRowEvent("y002533320.*$!D8", values, { nowMs: Date.now() + 100 });
console.log(values.current_force_curve); // undefined

// Process z frame - force curve completed!
values = parseSmartRowEvent("z00253!!!!!!!!7C", values, { nowMs: Date.now() + 200 });
console.log(values.current_force_curve?.distance); // 253
console.log(values.latest_force_curves.length); // 1
```

## Utility Functions

### Character Encoding

```typescript
function charToForceValue(char: string): number;
```

Converts ASCII character to force value (0-19).

**Parameters:**

- `char`: Single ASCII character (33-52 range)

**Returns:** Force value 0-19, or 0 for invalid characters

**Example:**

```typescript
charToForceValue("!"); // 0
charToForceValue("*"); // 9
charToForceValue("4"); // 19
```

### Force Curve Metrics

```typescript
function calculateStrokeMetrics(stroke: ForceCurveStroke) {
  const forces = stroke.samples.map((s) => s.force);

  return {
    peakForce: Math.max(...forces),
    averageForce: forces.reduce((a, b) => a + b, 0) / forces.length,
    forceIntegral: forces.reduce((a, b) => a + b, 0),
    catchForce: forces[0] || 0,
    finishForce: forces[forces.length - 1] || 0,
    driveLength: forces.filter((f) => f > 0).length,
    forceProfile: forces,
  };
}
```

**Returns:** Object with calculated stroke metrics

### Force Curve Quality Analysis

```typescript
function analyzeForceCurveQuality(stroke: ForceCurveStroke) {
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
```

## Constants

### Frame Types

```typescript
export const FRAMES = {
  FIRST_PART_FORCE_CURVE_MESSAGE: "x",
  SECOND_PART_FORCE_CURVE_MESSAGE: "y",
  THIRD_PART_FORCE_CURVE_MESSAGE: "z",
  // ... other frame types
} as const;
```

### Character Mapping

```typescript
// ASCII 33-52 maps to force values 0-19
const ASCII_FORCE_OFFSET = 33;
const MAX_FORCE_VALUE = 19;
```

## Usage Patterns

### Real-time Force Curve Display

```typescript
class ForceCurveDisplay {
  private values = INITIAL_VALUES;

  onSmartRowData(frame: string) {
    this.values = parseSmartRowEvent(frame, this.values, { nowMs: Date.now() });

    if (this.values.current_force_curve) {
      this.updateDisplay(this.values.current_force_curve);
    }
  }

  private updateDisplay(stroke: ForceCurveStroke) {
    const forces = stroke.samples.map((s) => s.force);
    // Update chart/visualization with force curve
    this.chart.setData(forces);
  }
}
```

### Stroke Analysis

```typescript
function analyzeStrokeConsistency(strokes: ForceCurveStroke[]) {
  const metrics = strokes.map(calculateStrokeMetrics);

  return {
    avgPeakForce: metrics.reduce((sum, m) => sum + m.peakForce, 0) / metrics.length,
    forceVariability: calculateVariability(metrics.map((m) => m.peakForce)),
    avgStrokeRate: calculateStrokeRate(strokes),
    technique: analyzeTechnique(metrics),
  };
}
```

### Data Export

```typescript
function exportForceCurveData(strokes: ForceCurveStroke[]) {
  return {
    version: "1.0",
    timestamp: Date.now(),
    strokeCount: strokes.length,
    strokes: strokes.map((stroke) => ({
      distance: stroke.distance,
      timestamp: stroke.timestamp,
      samples: stroke.samples,
      metrics: calculateStrokeMetrics(stroke),
    })),
  };
}
```

## Error Handling

### Common Error Scenarios

1. **Incomplete Sequences**

   ```typescript
   // Missing Z frame - no force curve generated
   values = parseSmartRowEvent("x00253!*.02233E5", values);
   values = parseSmartRowEvent("y002533320.*$!D8", values);
   // values.current_force_curve remains undefined
   ```

2. **Out-of-Order Frames**

   ```typescript
   // Y frame before X frame - sequence resets
   values = parseSmartRowEvent("y002533320.*$!D8", values); // Ignored
   values = parseSmartRowEvent("x00253!*.02233E5", values); // New sequence starts
   ```

3. **Invalid Characters**
   ```typescript
   // Non-ASCII 33-52 characters default to force value 0
   charToForceValue("~"); // Returns 0
   ```

### Validation

```typescript
function validateForceCurve(stroke: ForceCurveStroke): boolean {
  return (
    stroke.isComplete &&
    stroke.samples.length >= 10 &&
    stroke.samples.every((s) => s.force >= 0 && s.force <= 19)
  );
}
```

## Performance Notes

- **Memory**: History limited to 10 strokes to prevent unbounded growth
- **CPU**: Minimal overhead, only processes x/y/z frames
- **State**: Single global state instance (consider per-client for multi-user)

## Migration Guide

### From Previous Versions

If upgrading from a version without force curve support:

1. **Update SmartRowValues type usage**:

   ```typescript
   // Old
   const values: SmartRowValues = {
     /* ... */
   };

   // New - add force curve fields
   const values: SmartRowValues = {
     /* ... existing fields ... */
     latest_force_curves: [],
   };
   ```

2. **Handle new optional fields**:

   ```typescript
   // Check for force curve availability
   if (values.current_force_curve) {
     // Use force curve data
   }
   ```

3. **Update tests**:
   ```typescript
   // Add latest_force_curves to expected values
   expect(resetValues).toEqual({
     // ... existing fields ...
     latest_force_curves: [],
   });
   ```

## See Also

- [SmartRow Force Curve Parsing Guide](./smartrow-force-curve-parsing.md)
- [SmartRow Protocol Documentation](./smartrow_protocol.md)
- [Test Examples](../src/tests/smartrow_force_curve_integration.test.ts)
