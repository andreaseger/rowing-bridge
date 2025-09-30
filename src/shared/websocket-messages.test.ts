import { test, expect } from "bun:test";

import type {
  AntStatus,
  InboundMessage,
  OutboundMessage,
  AntControlCommand,
  AntStatusEvent,
} from "./websocket-messages";

test("shared ws types module exists and exports message shapes", () => {
  const cmd: AntControlCommand = {
    channel: "control.command",
    payload: { type: "ant_start", timestamp_ms: Date.now() },
  };
  const evt: AntStatusEvent = {
    channel: "server.event",
    payload: {
      type: "ant_status",
      timestamp_ms: Date.now(),
      ant_status: {
        status: "disconnected",
        deviceInfo: null,
        errorMessage: null,
        lastBroadcast: null,
      },
    },
  };

  const inbound: InboundMessage = evt;
  const outbound: OutboundMessage = cmd;

  const s: AntStatus = inbound.payload.ant_status;
  expect(s.status).toBeDefined();
  expect(outbound.channel).toBe("control.command");
});
