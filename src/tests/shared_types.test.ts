import { test, expect } from "bun:test";

// These imports will fail until the shared modules are implemented (TDD: red phase)
import type { Telemetry, UnifiedTelemetry } from "../shared/telemetry";
import type {
  AntStatus,
  InboundMessage,
  OutboundMessage,
  AntControlCommand,
  AntStatusEvent,
} from "../shared/ws";

test("shared telemetry types module exists and exports expected types", () => {
  const sample: Telemetry = {
    timestamp_ms: Date.now(),
    strokeRate_spm: 20,
    strokeCount: 10,
  };
  const unified: UnifiedTelemetry = { ...sample, source: "smartrow" };
  expect(unified.strokeRate_spm).toBe(20);
});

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
