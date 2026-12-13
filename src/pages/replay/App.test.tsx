import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "preact-render-to-string";

import { ReplayPage } from "./App";

describe("ReplayPage UI", () => {
  test("renders the controls and the live screen", () => {
    const html = renderToStaticMarkup(<ReplayPage />);
    expect(html).toMatch(/data-testid="replay-dropzone"/);
    expect(html).toContain(">Start<");
    expect(html).toContain(">Stop<");
    expect(html).toContain(">Reset<");
    expect(html).toMatch(/data-testid="live-screen"/);
    expect(html).toMatch(/data-testid="live-gauge"/);
  });
});
