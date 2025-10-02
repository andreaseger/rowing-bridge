import { describe, test, expect } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ForceCurveRecharts } from "./ForceCurveRecharts";

describe("ForceCurveRecharts", () => {
  test("renders empty state when no stroke data is provided", () => {
    const html = renderToStaticMarkup(<ForceCurveRecharts stroke={null} />);
    expect(html).toContain("No strokes yet");
  });

  test("renders chart container with stroke data", () => {
    const html = renderToStaticMarkup(
      <ForceCurveRecharts
        stroke={{
          distance: 100,
          isComplete: true,
          samples: [
            { position: 0, force: 0 },
            { position: 5, force: 10 },
            { position: 10, force: 5 },
          ],
        }}
      />,
    );
    expect(html).toContain("Force Curve");
    // Recharts renders with ResponsiveContainer
    expect(html).toContain("recharts-responsive-container");
  });

  test("renders both current and previous stroke when provided", () => {
    const html = renderToStaticMarkup(
      <ForceCurveRecharts
        stroke={{
          distance: 100,
          isComplete: true,
          samples: [
            { position: 0, force: 0 },
            { position: 5, force: 10 },
            { position: 10, force: 5 },
          ],
        }}
        previousStroke={{
          distance: 90,
          isComplete: true,
          samples: [
            { position: 0, force: 0 },
            { position: 5, force: 8 },
            { position: 10, force: 4 },
          ],
        }}
      />,
    );
    // Should contain the chart container (Recharts elements render in browser, not SSR)
    expect(html).toContain("recharts-responsive-container");
    expect(html).toContain("Force Curve");
  });

  test("renders with data-testid for integration testing", () => {
    const html = renderToStaticMarkup(
      <ForceCurveRecharts
        stroke={{
          distance: 100,
          isComplete: true,
          samples: [
            { position: 0, force: 0 },
            { position: 5, force: 10 },
            { position: 10, force: 5 },
          ],
        }}
      />,
    );
    expect(html).toContain('data-testid="force-curve-recharts"');
  });
});
