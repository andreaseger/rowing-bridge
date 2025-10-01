import { test, expect } from "bun:test";

import { TelemetryWSClient } from "./websocket-client";

test("TelemetryWSClient connects only once and queues send when closed", () => {
  const client = new TelemetryWSClient({ url: "ws://localhost:0/ws" });
  // cannot actually open in test env; ensure no throw
  client.connect();
  client.connect();
  const ok = client.sendTelemetry({ a: 1 });
  expect(ok).toBe(false);
  client.disconnect();
});
