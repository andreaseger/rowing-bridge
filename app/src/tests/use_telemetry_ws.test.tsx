import { render, cleanup } from "@testing-library/react";
import { test, expect, beforeAll, afterEach, afterAll } from "bun:test";
import { JSDOM } from "jsdom";
import React from "react";

import { useTelemetryWS } from "../frontend/hooks/useTelemetryWS";

function TestComponent({ factory }: { factory: any }) {
  const { wsStatus, wsClient } = useTelemetryWS({ clientFactory: factory, url: "ws://x/ws" });
  return (
    <div>
      <span data-testid="status">{wsStatus}</span>
      <span data-testid="hasClient">{wsClient ? "yes" : "no"}</span>
    </div>
  );
}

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

afterEach(() => {
  cleanup();
});

afterAll(() => {
  (globalThis as any).window = originalWindow;
  (globalThis as any).document = originalDocument;
  (globalThis as any).CustomEvent = originalCustomEvent;
});

test("useTelemetryWS connects on mount and disconnects on unmount via injected factory", () => {
  const calls: string[] = [];
  const mockClient = {
    connect: () => calls.push("connect"),
    disconnect: () => calls.push("disconnect"),
    send: () => {},
    sendTelemetry: () => false,
  } as any;
  const factory = () => mockClient;

  const r = render(<TestComponent factory={factory} />);

  expect(calls).toContain("connect");

  r.unmount();

  expect(calls).toContain("disconnect");
});
