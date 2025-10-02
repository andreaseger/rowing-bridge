import React from "react";

import { ForceCurveRecharts } from "./ForceCurveRecharts";

/**
 * Example usage of ForceCurveRecharts component
 *
 * This file demonstrates how to use the ForceCurveRecharts component
 * to display force curve data from smartrow devices.
 */

export function ForceCurveRechartsExample() {
  // Example: Current stroke data
  const currentStroke = {
    distance: 100,
    isComplete: true,
    samples: [
      { position: 0, force: 2 },
      { position: 1, force: 5 },
      { position: 2, force: 8 },
      { position: 3, force: 12 },
      { position: 4, force: 15 },
      { position: 5, force: 18 },
      { position: 6, force: 20 },
      { position: 7, force: 22 },
      { position: 8, force: 21 },
      { position: 9, force: 18 },
      { position: 10, force: 15 },
      { position: 11, force: 12 },
      { position: 12, force: 8 },
      { position: 13, force: 5 },
      { position: 14, force: 2 },
    ],
  };

  // Example: Previous stroke data (for comparison)
  const previousStroke = {
    distance: 90,
    isComplete: true,
    samples: [
      { position: 0, force: 1 },
      { position: 1, force: 4 },
      { position: 2, force: 7 },
      { position: 3, force: 10 },
      { position: 4, force: 13 },
      { position: 5, force: 16 },
      { position: 6, force: 18 },
      { position: 7, force: 19 },
      { position: 8, force: 18 },
      { position: 9, force: 16 },
      { position: 10, force: 13 },
      { position: 11, force: 10 },
      { position: 12, force: 7 },
      { position: 13, force: 4 },
      { position: 14, force: 1 },
    ],
  };

  return (
    <div className="space-y-4 p-4">
      <h2 className="text-lg font-semibold">ForceCurveRecharts Examples</h2>

      {/* Example 1: Only current stroke */}
      <div>
        <h3 className="mb-2 text-sm font-medium">Example 1: Current Stroke Only</h3>
        <ForceCurveRecharts stroke={currentStroke} />
      </div>

      {/* Example 2: Current and previous stroke */}
      <div>
        <h3 className="mb-2 text-sm font-medium">
          Example 2: Current + Previous Stroke (Comparison)
        </h3>
        <ForceCurveRecharts stroke={currentStroke} previousStroke={previousStroke} />
      </div>

      {/* Example 3: No data */}
      <div>
        <h3 className="mb-2 text-sm font-medium">Example 3: No Data</h3>
        <ForceCurveRecharts stroke={null} />
      </div>

      {/* Usage with smartrow data */}
      <div className="mt-4 rounded border border-gray-300 bg-gray-50 p-4">
        <h3 className="mb-2 text-sm font-bold">Usage with SmartRow data:</h3>
        <pre className="overflow-x-auto text-xs">
          {`import { ForceCurveRecharts } from "./ForceCurveRecharts";

// Get the latest and previous force curves from smartrow values
const lastForceCurve = smartRowValues.current_force_curve;
const previousForceCurve = smartRowValues.latest_force_curves[
  smartRowValues.latest_force_curves.length - 2
];

// Render the component
<ForceCurveRecharts
  stroke={lastForceCurve}
  previousStroke={previousForceCurve}
/>`}
        </pre>
      </div>
    </div>
  );
}

export default ForceCurveRechartsExample;
