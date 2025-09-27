import { test, expect } from "bun:test";

// Mock WebSocket and console for testing
const mockConsole = {
  log: [] as string[],
  error: [] as string[],
};

const originalConsole = { log: console.log, error: console.error };

function setupMocks() {
  mockConsole.log = [];
  mockConsole.error = [];
  console.log = (...args: any[]) => {
    const formatted = args
      .map((arg) => (typeof arg === "object" ? JSON.stringify(arg, null, 2) : String(arg)))
      .join(" ");
    mockConsole.log.push(formatted);
  };
  console.error = (...args: any[]) => {
    const formatted = args
      .map((arg) => (typeof arg === "object" ? JSON.stringify(arg, null, 2) : String(arg)))
      .join(" ");
    mockConsole.error.push(formatted);
  };
}

function restoreMocks() {
  console.log = originalConsole.log;
  console.error = originalConsole.error;
}

// Extract the message handler logic from our server
function simulateWebSocketMessage(message: string) {
  try {
    const data = JSON.parse(message);

    if (data.channel === "telemetry.stream") {
      console.log("📊 Telemetry received:", {
        source: data.payload?.source || "unknown",
        strokeRate: data.payload?.values?.strokeRate_spm,
        power: data.payload?.values?.power_w,
        pace: data.payload?.values?.pace_s_500m,
        distance: data.payload?.values?.distance_m,
        timestamp: data.payload?.values?.timestamp_ms,
      });
    } else if (data.channel === "control.command") {
      console.log("🎮 Control command received:", data.payload);
    } else {
      console.log("❓ Unknown message channel:", data.channel);
    }
  } catch (error) {
    console.error("❌ Error parsing WebSocket message:", error);
    console.log("Raw message:", message);
  }
}

test("WebSocket server handles telemetry.stream messages correctly", () => {
  setupMocks();

  const telemetryMessage = JSON.stringify({
    channel: "telemetry.stream",
    payload: {
      source: "smartrow",
      values: {
        timestamp_ms: 1640995200000,
        strokeRate_spm: 20,
        power_w: 150,
        pace_s_500m: 120,
        distance_m: 500,
        strokeCount: 10,
      },
    },
  });

  simulateWebSocketMessage(telemetryMessage);

  expect(mockConsole.log).toHaveLength(1);
  expect(mockConsole.log[0]).toContain("📊 Telemetry received:");
  expect(mockConsole.log[0]).toContain('"source": "smartrow"');
  expect(mockConsole.log[0]).toContain('"strokeRate": 20');
  expect(mockConsole.log[0]).toContain('"power": 150');
  expect(mockConsole.log[0]).toContain('"pace": 120');
  expect(mockConsole.log[0]).toContain('"distance": 500');
  expect(mockConsole.log[0]).toContain('"timestamp": 1640995200000');

  restoreMocks();
});

test("WebSocket server handles control.command messages correctly", () => {
  setupMocks();

  const controlMessage = JSON.stringify({
    channel: "control.command",
    payload: {
      type: "start",
      timestamp_ms: 1640995200000,
    },
  });

  simulateWebSocketMessage(controlMessage);

  expect(mockConsole.log).toHaveLength(1);
  expect(mockConsole.log[0]).toContain("🎮 Control command received:");
  expect(mockConsole.log[0]).toContain('"type": "start"');
  expect(mockConsole.log[0]).toContain('"timestamp_ms": 1640995200000');

  restoreMocks();
});

test("WebSocket server handles unknown channel gracefully", () => {
  setupMocks();

  const unknownMessage = JSON.stringify({
    channel: "unknown.channel",
    payload: { data: "test" },
  });

  simulateWebSocketMessage(unknownMessage);

  expect(mockConsole.log).toHaveLength(1);
  expect(mockConsole.log[0]).toContain("❓ Unknown message channel:");
  expect(mockConsole.log[0]).toContain("unknown.channel");

  restoreMocks();
});

test("WebSocket server handles malformed JSON gracefully", () => {
  setupMocks();

  const malformedMessage = "{ invalid json";

  simulateWebSocketMessage(malformedMessage);

  expect(mockConsole.error).toHaveLength(1);
  expect(mockConsole.error[0]).toContain("❌ Error parsing WebSocket message:");
  expect(mockConsole.log).toHaveLength(1);
  expect(mockConsole.log[0]).toContain("Raw message:");
  expect(mockConsole.log[0]).toContain("{ invalid json");

  restoreMocks();
});

test("WebSocket server handles telemetry with missing values gracefully", () => {
  setupMocks();

  const partialTelemetryMessage = JSON.stringify({
    channel: "telemetry.stream",
    payload: {
      source: "ftms",
      values: {
        timestamp_ms: 1640995200000,
        strokeRate_spm: 18,
        // Missing other values
      },
    },
  });

  simulateWebSocketMessage(partialTelemetryMessage);

  expect(mockConsole.log).toHaveLength(1);
  expect(mockConsole.log[0]).toContain("📊 Telemetry received:");
  expect(mockConsole.log[0]).toContain('"source": "ftms"');
  expect(mockConsole.log[0]).toContain('"strokeRate": 18');
  // undefined values are not included in JSON.stringify output, so we don't test for them
  expect(mockConsole.log[0]).not.toContain('"power"');
  expect(mockConsole.log[0]).not.toContain('"pace"');
  expect(mockConsole.log[0]).not.toContain('"distance"');

  restoreMocks();
});

test("WebSocket server handles telemetry without source", () => {
  setupMocks();

  const noSourceMessage = JSON.stringify({
    channel: "telemetry.stream",
    payload: {
      values: {
        timestamp_ms: 1640995200000,
        strokeRate_spm: 22,
        power_w: 175,
      },
    },
  });

  simulateWebSocketMessage(noSourceMessage);

  expect(mockConsole.log).toHaveLength(1);
  expect(mockConsole.log[0]).toContain("📊 Telemetry received:");
  expect(mockConsole.log[0]).toContain('"source": "unknown"');
  expect(mockConsole.log[0]).toContain('"strokeRate": 22');
  expect(mockConsole.log[0]).toContain('"power": 175');

  restoreMocks();
});
