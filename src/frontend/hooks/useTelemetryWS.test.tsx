/// <reference lib="dom" />

import { render, cleanup } from "@testing-library/react";
import { test, expect, afterEach } from "bun:test";
import React from "react";

import { useTelemetryWS } from "./useTelemetryWS";

type TestComponentProps = {
  factory: any;
  tick?: number;
};

function TestComponent({ factory, tick = 0 }: TestComponentProps) {
  const { wsStatus, wsClient } = useTelemetryWS({ clientFactory: factory, url: "ws://x/ws" });
  return (
    <div>
      <span data-testid="status">{wsStatus}</span>
      <span data-testid="hasClient">{wsClient ? "yes" : "no"}</span>
      <span data-testid="tick">{tick}</span>
    </div>
  );
}

afterEach(() => {
  cleanup();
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

test("useTelemetryWS keeps existing connection across rerenders with stable inputs", () => {
  const calls: string[] = [];
  const mockClient = {
    connect: () => calls.push("connect"),
    disconnect: () => calls.push("disconnect"),
    send: () => {},
    sendTelemetry: () => false,
  } as any;

  const factory = () => mockClient;

  const { rerender } = render(<TestComponent factory={factory} tick={0} />);

  expect(calls).toEqual(["connect"]);

  rerender(<TestComponent factory={factory} tick={1} />);

  expect(calls).toEqual(["connect"]);
});

test("useTelemetryWS does not reconnect when clientFactory identity changes but url is stable", () => {
  const calls: string[] = [];
  const mockClient = {
    connect: () => calls.push("connect"),
    disconnect: () => calls.push("disconnect"),
    send: () => {},
    sendTelemetry: () => false,
  } as any;

  const createFactory = () => () => mockClient;

  const { rerender } = render(<TestComponent factory={createFactory()} tick={0} />);

  expect(calls).toEqual(["connect"]);

  rerender(<TestComponent factory={createFactory()} tick={1} />);

  expect(calls).toEqual(["connect"]);
});
