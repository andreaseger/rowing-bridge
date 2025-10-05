import { render, cleanup } from "@testing-library/react";
import { describe, expect, test, beforeAll, afterEach, afterAll } from "bun:test";
import { JSDOM } from "jsdom";
import React from "react";

import CircularDistanceGauge from "./CircularDistanceGauge";
import type { UnifiedTelemetry } from "../../features/common";

const base: UnifiedTelemetry = {
  timestampMs: Date.now(),
  strokeRateSpm: 0,
  strokeCount: 0,
  distanceMeters: 0,
  elapsedTimeSeconds: 0,
  paceSecondsPer500m: 120,
  source: "smartrow",
};

describe("CircularDistanceGauge", () => {
  const originalWindow = (globalThis as any).window;
  const originalDocument = (globalThis as any).document;
  const originalCustomEvent = (globalThis as any).CustomEvent;

  beforeAll(() => {
    (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
    const dom = new JSDOM("<!doctype html><html><body></body></html>");
    (globalThis as any).window = dom.window as any;
    (globalThis as any).document = dom.window.document as any;
    (globalThis as any).CustomEvent = dom.window.CustomEvent as any;
  });

  afterEach(() => cleanup());

  afterAll(() => {
    (globalThis as any).window = originalWindow;
    (globalThis as any).document = originalDocument;
    (globalThis as any).CustomEvent = originalCustomEvent;
  });
  test("renders with zero progress", () => {
    const { getAllByTestId, getByText } = render(<CircularDistanceGauge data={{ ...base }} />);
    const ticks = getAllByTestId("outer-tick");
    const active = ticks.filter((el) => el.getAttribute("data-active") === "true");
    expect(ticks.length).toBe(100);
    expect(active.length).toBe(0);
    expect(getByText("0:00")).toBeTruthy();
    expect(getByText("0m")).toBeTruthy();
  });

  test("outer ring fills by 100m and resets", () => {
    const r1 = render(<CircularDistanceGauge data={{ ...base, distanceMeters: 96 }} />);
    let active = r1
      .getAllByTestId("outer-tick")
      .filter((el) => el.getAttribute("data-active") === "true");
    expect(active.length).toBe(96);

    // Now 110m -> 10 active
    cleanup();
    const r2 = render(<CircularDistanceGauge data={{ ...base, distanceMeters: 110 }} />);
    active = r2
      .getAllByTestId("outer-tick")
      .filter((el) => el.getAttribute("data-active") === "true");
    expect(active.length).toBe(10);
  });

  test("shows HR when available else pace", () => {
    const r1 = render(<CircularDistanceGauge data={{ ...base, heartRateBpm: 96 }} />);
    expect(r1.getByText(/96\s*bpm/)).toBeTruthy();

    const r2 = render(
      <CircularDistanceGauge data={{ ...base, heartRateBpm: undefined, paceSecondsPer500m: 95 }} />,
    );
    expect(r2.getByText("1:35/500m")).toBeTruthy();
  });

  test("elapsed time switches to hh:mm:ss at 60m+", () => {
    const r1 = render(<CircularDistanceGauge data={{ ...base, elapsedTimeSeconds: 65 }} />);
    expect(r1.getByText("1:05")).toBeTruthy();
    const r2 = render(<CircularDistanceGauge data={{ ...base, elapsedTimeSeconds: 3665 }} />);
    expect(r2.getByText("1:01:05")).toBeTruthy();
  });

  test("accepts padding prop for responsive sizing", () => {
    const { container } = render(<CircularDistanceGauge data={base} padding={0.2} />);
    const wrapper = container.firstChild as HTMLElement;
    expect(wrapper.style.padding).toBe("20%");
  });
});
