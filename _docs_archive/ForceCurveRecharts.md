# ForceCurveRecharts Component

## Overview

`ForceCurveRecharts` is a React component for visualizing rowing force curve data using the Recharts library. It displays the current stroke as a line chart and optionally overlays a previous stroke as a faded area chart for comparison.

## Features

- **Current Stroke Display**: Shows the current force curve as a prominent line chart
- **Previous Stroke Comparison**: Optionally displays a previous stroke as a faded background area
- **Responsive Design**: Automatically adjusts to container size
- **Peak Force Display**: Shows the peak force value for the current stroke
- **Interactive Tooltip**: Hover over data points to see detailed values
- **Empty State**: Displays "No strokes yet" when no data is available
- **Theme Integration**: Uses CSS variables for consistent theming with the rest of the application
- **Performance Optimized**: Uses React.memo with custom prop comparison to only re-render when force curve data actually changes

## Installation

The component is already included in the project with Recharts as a dependency:

```bash
bun install recharts
```

## Usage

### Basic Usage (Current Stroke Only)

```tsx
import { ForceCurveRecharts } from "./frontend/components/ForceCurveRecharts";

function MyComponent() {
  const stroke = {
    samples: [
      { position: 0, force: 2 },
      { position: 5, force: 18 },
      { position: 10, force: 15 },
      { position: 14, force: 2 },
    ],
  };

  return <ForceCurveRecharts stroke={stroke} />;
}
```

### With Previous Stroke Comparison

```tsx
import { ForceCurveRecharts } from "./frontend/components/ForceCurveRecharts";

function MyComponent() {
  const currentStroke = {
    samples: [
      { position: 0, force: 2 },
      { position: 5, force: 20 },
      { position: 10, force: 15 },
      { position: 14, force: 2 },
    ],
  };

  const previousStroke = {
    samples: [
      { position: 0, force: 1 },
      { position: 5, force: 16 },
      { position: 10, force: 13 },
      { position: 14, force: 1 },
    ],
  };

  return <ForceCurveRecharts stroke={currentStroke} previousStroke={previousStroke} />;
}
```

### Integration with SmartRow Data

```tsx
import { ForceCurveRecharts } from "./frontend/components/ForceCurveRecharts";
import type { SmartRowValues } from "../features/smartrow/parser";

function Dashboard({ smartRowValues }: { smartRowValues: SmartRowValues }) {
  const currentStroke = smartRowValues.current_force_curve;
  const previousStroke =
    smartRowValues.latest_force_curves[smartRowValues.latest_force_curves.length - 2];

  return <ForceCurveRecharts stroke={currentStroke} previousStroke={previousStroke} />;
}
```

## Props

### `ForceCurveRechartsProps`

| Prop             | Type                       | Required | Description                                                   |
| ---------------- | -------------------------- | -------- | ------------------------------------------------------------- |
| `stroke`         | `ForceCurveStroke \| null` | Yes      | The current stroke data to display                            |
| `previousStroke` | `ForceCurveStroke \| null` | No       | Previous stroke data for comparison (displayed as faded area) |

### `ForceCurveStroke`

```typescript
type ForceCurveStroke = {
  samples: ForceCurveSample[];
};
```

### `ForceCurveSample`

```typescript
type ForceCurveSample = {
  position: number; // Sample position within stroke (0-20, where 0=catch, 14-20=finish)
  force: number; // Force value (0-35, calibrated units)
};
```

## Data Format

- **Position**: Integer from 0 to 20, representing the position in the rowing stroke
  - 0 = Catch (start of drive)
  - 7-14 = Mid-drive to finish
  - 15-20 = Recovery/padding
- **Force**: Numeric value from 0 to 35, representing the force applied
  - Values are already calibrated by the SmartRow parser
  - 0 = No force
  - 35 = Maximum force

## Styling

The component uses CSS variables for theming, ensuring consistency with the rest of the application:

- `--panel-bg`: Background color of the component container
- `--panel-border`: Border color
- `--text-muted`: Color for labels and axis text
- `--text-primary`: Color for tooltip text
- `--accent`: Color for the current stroke line

## Comparison with Original ForceCurve Component

### Original Component (`ForceCurve.tsx`)

- Custom SVG rendering
- Manual axis drawing with arrows
- Polyline for curve rendering
- Peak force guide with dashed line
- Fixed viewBox dimensions

### New Component (`ForceCurveRecharts.tsx`)

- Uses Recharts library (declarative components)
- Built-in responsive container
- Interactive tooltips
- Support for previous stroke comparison
- Easier to maintain and extend

## Testing

The component includes comprehensive unit tests:

```bash
bun test src/frontend/components/ForceCurveRecharts.test.tsx
```

Test coverage includes:

- Empty state rendering
- Chart rendering with stroke data
- Current and previous stroke comparison
- Peak force display
- Component container and data attributes

## Migration Guide

To migrate from the original `ForceCurve` component:

1. Replace the import:

   ```tsx
   // Before
   import ForceCurve from "./frontend/components/ForceCurve";

   // After
   import { ForceCurveRecharts } from "./frontend/components/ForceCurveRecharts";
   ```

2. Update the component usage:

   ```tsx
   // Before
   <ForceCurve stroke={lastForceCurve} />

   // After (with comparison)
   <ForceCurveRecharts
     stroke={lastForceCurve}
     previousStroke={previousForceCurve}
   />
   ```

3. The data format and interface remain the same, so no changes to data processing are needed.

## Performance Considerations

### React.memo Optimization

The `ForceCurveRecharts` component uses `React.memo` with a custom `arePropsEqual` function that performs deep equality checks:

- **Stroke data**: Compares sample positions and force values to detect actual data changes
- **Previous stroke data**: Same comparison for previous stroke samples
- **Current force**: Simple equality check for the current force value

This ensures the component only re-renders when the actual force curve data changes, not when other telemetry values (like heart rate, distance, etc.) change.

### Optimized Data Transformation

- The `chartData` transformation uses `useMemo` with proper dependencies to avoid recalculating the chart data structure unless the stroke or previous stroke data actually changes
- Recharts automatically handles responsive updates
- The ResponsiveContainer ensures smooth resizing without layout thrashing

### Benefits in Real-Time Applications

When used in applications with high-frequency telemetry updates (like the main rowing app), this optimization provides:

- **Reduced CPU usage**: Eliminates unnecessary re-renders when other telemetry updates
- **Better user experience**: Smoother UI performance, especially during high-frequency telemetry updates
- **Lower memory pressure**: Avoids creating new object references unnecessarily

## Future Enhancements

Potential improvements for future versions:

- Configurable axis ranges
- Multiple stroke comparison (overlay 3+ strokes)
- Stroke-to-stroke animation transitions
- Export chart as image functionality
- Customizable color schemes for different stroke types
- Statistical overlays (average, standard deviation)

## License

Part of the rowing_brige project - MIT License
