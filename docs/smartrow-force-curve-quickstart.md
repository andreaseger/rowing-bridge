# SmartRow Force Curve Quick Start

## TL;DR

SmartRow force curves are now automatically parsed! Just use the existing `parseSmartRowEvent` function and access force curve data from the result.

## Basic Usage

```typescript
import { parseSmartRowEvent, INITIAL_VALUES } from './parser';

let values = INITIAL_VALUES;

// Process SmartRow frames as usual
values = parseSmartRowEvent(frame, values, { nowMs: Date.now() });

// Check for new force curve data
if (values.current_force_curve) {
  const stroke = values.current_force_curve;
  console.log(`Stroke at ${stroke.distance}m`);
  console.log(`Force curve:`, stroke.samples.map(s => s.force));
}
```

## What You Get

### Per Stroke
- **15 force samples** per stroke (0-19 scale)
- **Distance** when stroke occurred
- **Timestamp** of stroke start
- **Sample positions** (0=catch, 14=finish)

### History
- **Last 10 strokes** in `values.latest_force_curves`
- **Current stroke** in `values.current_force_curve`

## Force Curve Structure

```typescript
interface ForceCurveStroke {
  distance: number;           // Meters when stroke occurred
  samples: ForceCurveSample[]; // 15 force samples
  isComplete: boolean;        // All x/y/z frames received
  timestamp?: number;         // When stroke started
}

interface ForceCurveSample {
  force: number;    // 0-19 scale (needs calibration)
  position: number; // 0=catch, 14=finish
}
```

## Quick Metrics

```typescript
function getStrokeMetrics(stroke: ForceCurveStroke) {
  const forces = stroke.samples.map(s => s.force);
  return {
    peak: Math.max(...forces),
    average: forces.reduce((a, b) => a + b, 0) / forces.length,
    work: forces.reduce((a, b) => a + b, 0), // Approximation
  };
}
```

## Visualization

```typescript
function createForceChart(stroke: ForceCurveStroke) {
  return stroke.samples.map(sample => ({
    x: sample.position,     // 0-14 (catch to finish)
    y: sample.force,        // 0-19 (force magnitude)
    phase: sample.position < 7 ? 'drive' : 'finish'
  }));
}
```

## Real-time Display

```typescript
class ForceCurveMonitor {
  onSmartRowFrame(frame: string) {
    this.values = parseSmartRowEvent(frame, this.values, { nowMs: Date.now() });
    
    // New stroke completed?
    if (this.values.current_force_curve !== this.lastStroke) {
      this.displayForceCurve(this.values.current_force_curve);
      this.lastStroke = this.values.current_force_curve;
    }
  }
}
```

## Frame Sequence

Force curves come as 3 sequential frames:

1. **X frame**: `x00253!*.02233E5` (7 samples, catch/drive)
2. **Y frame**: `y002533320.*$!D8` (8 samples, drive/finish)  
3. **Z frame**: `z00253!!!!!!!!7C` (padding, recovery)

The parser handles this automatically - you just get complete strokes!

## Character Encoding

Force values use ASCII 33-52:
- `!` = 0 (no force)
- `"` = 1, `#` = 2, ... 
- `4` = 19 (max force)

## Calibration Needed

The 0-19 scale needs calibration to real force units:

```typescript
// You'll need to determine these values for your setup
const FORCE_SCALE = 10.0;  // Example: 10N per unit
const FORCE_OFFSET = 0.0;

function calibrateForce(rawForce: number): number {
  return (rawForce * FORCE_SCALE) + FORCE_OFFSET;
}
```

## Typical Force Curve

```
Position: 0  1  2  3  4  5  6  7  8  9 10 11 12 13 14
Force:    2  5  8 12 15 18 17 15 12  8  5  3  1  0  0
Phase:   [--- Catch/Drive ---][--- Drive/Finish ---]
```

## Error Handling

The parser handles errors gracefully:
- Missing frames → no force curve generated
- Invalid characters → default to force 0
- Out-of-order frames → sequence restarts

## Performance

- ✅ Minimal overhead (only processes x/y/z frames)
- ✅ Memory bounded (max 10 stroke history)
- ✅ No breaking changes to existing code

## Need More Details?

- [Complete Documentation](./smartrow-force-curve-parsing.md)
- [API Reference](./smartrow-force-curve-api.md)
- [Test Examples](../app/src/tests/smartrow_force_curve_integration.test.ts)
