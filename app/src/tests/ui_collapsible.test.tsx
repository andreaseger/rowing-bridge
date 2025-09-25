import { describe, test, expect } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { Collapsible } from "../frontend/components/Collapsible";

describe("Collapsible", () => {
  test("is collapsed by default and renders header", () => {
    const html = renderToStaticMarkup(
      <Collapsible title="Log" defaultOpen={false}>
        <div>content</div>
      </Collapsible>,
    );
    expect(html).toContain(">Log<");
    // Default closed should not render children content
    expect(html).not.toContain(">content<");
  });

  test("can render open by default", () => {
    const html = renderToStaticMarkup(
      <Collapsible title="Log" defaultOpen>
        <div>content</div>
      </Collapsible>,
    );
    expect(html).toContain(">Log<");
    expect(html).toContain(">content<");
  });
});


