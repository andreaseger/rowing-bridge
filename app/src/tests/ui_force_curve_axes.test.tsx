import { describe, test, expect } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ForceCurve } from "../frontend/components/ForceCurve";

describe("ForceCurve axes", () => {
  test("renders X and Y axes regardless of stroke data", () => {
    const htmlEmpty = renderToStaticMarkup(<ForceCurve stroke={null} />);
    expect(htmlEmpty).toMatch(/data-testid="force-axis-x"/);
    expect(htmlEmpty).toMatch(/data-testid="force-axis-y"/);

    const htmlWithData = renderToStaticMarkup(
      <ForceCurve
        stroke={{
          samples: [
            { position: 0, force: 0 },
            { position: 5, force: 10 },
            { position: 10, force: 0 },
          ],
        }}
      />,
    );
    expect(htmlWithData).toMatch(/data-testid="force-axis-x"/);
    expect(htmlWithData).toMatch(/data-testid="force-axis-y"/);
  });
});
