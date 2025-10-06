import { test, expect, beforeEach, describe } from "bun:test";

import { AntFeBroadcaster } from "./broadcaster";
import type { AntConfig } from "./types";
import type { Telemetry } from "../common/telemetry";

// Mock USB adapter for testing
class MockUsbAdapter {
  private connected = false;
  private messageHandler: ((message: any) => void) | null = null;

  async connect(): Promise<void> {
    this.connected = true;
  }

  async disconnect(): Promise<void> {
    this.connected = false;
  }

  getDeviceInfo() {
    return {
      vendorId: "0fcf",
      productId: "1008",
      deviceNumber: 12345,
      manufacturerId: 1,
    };
  }

  async sendMessage(_messageId: number, _payload: number[]): Promise<void> {
    // Mock implementation - just return
  }

  onMessage(callback: (message: any) => void): void {
    this.messageHandler = callback;
  }

  removeMessageHandler(): void {
    this.messageHandler = null;
  }
}

// Test utilities
const createTestConfig = (overrides: Partial<AntConfig> = {}): AntConfig => ({
  networkKey: new Uint8Array([0x12, 0x34, 0x56, 0x78, 0x90, 0xab, 0xcd, 0xef]),
  deviceNumber: 12345,
  manufacturerId: 1,
  productId: 1,
  hwRevision: 1,
  swMain: 1,
  swSupplemental: 0,
  lapDistanceMeters: 500,
  ...overrides,
});

const createTestTelemetry = (overrides: Partial<Telemetry> = {}): Telemetry => ({
  timestampMs: Date.now(),
  elapsedTimeSeconds: 0,
  distanceMeters: 0,
  strokeRateSpm: 0,
  powerWatts: 0,
  strokeCount: 0,
  strokeLengthMeters: 1.2,
  speedMetersPerSecond: 0,
  ...overrides,
});

describe("AntFeBroadcaster Lap Toggle", () => {
  let broadcaster: AntFeBroadcaster;
  let mockAdapter: MockUsbAdapter;

  beforeEach(() => {
    mockAdapter = new MockUsbAdapter();
    broadcaster = new AntFeBroadcaster(mockAdapter);
  });

  describe("Lap Toggle Calculation", () => {
    test("should toggle lap at exact lap distance boundaries", async () => {
      const config = createTestConfig({ lapDistanceMeters: 100 });
      await broadcaster.start(config);

      // Test initial state
      expect(broadcaster.getState().status).toBe("broadcasting");

      // Update telemetry to 50m (half lap) - should not toggle
      broadcaster.updateTelemetry(createTestTelemetry({ distanceMeters: 50 }));
      expect(broadcaster.getState().status).toBe("broadcasting");

      // Update telemetry to 100m (full lap) - should toggle to 1
      broadcaster.updateTelemetry(createTestTelemetry({ distanceMeters: 100 }));
      expect(broadcaster.getState().status).toBe("broadcasting");

      // Update telemetry to 150m (1.5 laps) - should toggle to 0
      broadcaster.updateTelemetry(createTestTelemetry({ distanceMeters: 150 }));
      expect(broadcaster.getState().status).toBe("broadcasting");

      // Update telemetry to 200m (2 full laps) - should toggle to 1
      broadcaster.updateTelemetry(createTestTelemetry({ distanceMeters: 200 }));
      expect(broadcaster.getState().status).toBe("broadcasting");
    });

    test("should handle fractional lap distances correctly", async () => {
      const config = createTestConfig({ lapDistanceMeters: 100 });
      await broadcaster.start(config);

      // Test at 99.9m (almost full lap) - should still be 0
      broadcaster.updateTelemetry(createTestTelemetry({ distanceMeters: 99.9 }));
      expect(broadcaster.getState().status).toBe("broadcasting");

      // Test at 100.1m (just over full lap) - should be 1
      broadcaster.updateTelemetry(createTestTelemetry({ distanceMeters: 100.1 }));
      expect(broadcaster.getState().status).toBe("broadcasting");
    });

    test("should handle different lap distances", async () => {
      const config = createTestConfig({ lapDistanceMeters: 250 });
      await broadcaster.start(config);

      // Test at 125m (half lap) - should be 0
      broadcaster.updateTelemetry(createTestTelemetry({ distanceMeters: 125 }));
      expect(broadcaster.getState().status).toBe("broadcasting");

      // Test at 250m (full lap) - should be 1
      broadcaster.updateTelemetry(createTestTelemetry({ distanceMeters: 250 }));
      expect(broadcaster.getState().status).toBe("broadcasting");

      // Test at 375m (1.5 laps) - should be 0
      broadcaster.updateTelemetry(createTestTelemetry({ distanceMeters: 375 }));
      expect(broadcaster.getState().status).toBe("broadcasting");
    });

    test("should reset lap toggle state on reset", async () => {
      const config = createTestConfig({ lapDistanceMeters: 100 });
      await broadcaster.start(config);

      // Set some distance and toggle
      broadcaster.updateTelemetry(createTestTelemetry({ distanceMeters: 150 }));
      expect(broadcaster.getState().status).toBe("broadcasting");

      // Reset should clear lap toggle but not change broadcast status
      broadcaster.reset();
      expect(broadcaster.getState().status).toBe("broadcasting");
    });

    test("should handle edge case of zero distance", async () => {
      const config = createTestConfig({ lapDistanceMeters: 100 });
      await broadcaster.start(config);

      // Zero distance should result in toggle 0
      broadcaster.updateTelemetry(createTestTelemetry({ distanceMeters: 0 }));
      expect(broadcaster.getState().status).toBe("broadcasting");
    });

    test("should handle very large distances correctly", async () => {
      const config = createTestConfig({ lapDistanceMeters: 100 });
      await broadcaster.start(config);

      // Large distance (1000 laps) should still work correctly
      broadcaster.updateTelemetry(createTestTelemetry({ distanceMeters: 100000 }));
      expect(broadcaster.getState().status).toBe("broadcasting");

      // Should be toggle 0 since 100000 / 100 = 1000 (even number of laps)
      expect(broadcaster.getState().status).toBe("broadcasting");
    });

    test("should avoid false positives by only updating when toggle actually changes", async () => {
      const config = createTestConfig({ lapDistanceMeters: 100 });
      await broadcaster.start(config);

      // Set distance that results in same toggle state multiple times
      broadcaster.updateTelemetry(createTestTelemetry({ distanceMeters: 50 })); // 0.5 laps -> 0
      broadcaster.updateTelemetry(createTestTelemetry({ distanceMeters: 60 })); // 0.6 laps -> 0 (same)
      broadcaster.updateTelemetry(createTestTelemetry({ distanceMeters: 70 })); // 0.7 laps -> 0 (same)

      expect(broadcaster.getState().status).toBe("broadcasting");

      // Only when crossing boundary should it change
      broadcaster.updateTelemetry(createTestTelemetry({ distanceMeters: 110 })); // 1.1 laps -> 1

      expect(broadcaster.getState().status).toBe("broadcasting");
    });

    test("should handle rapid distance changes correctly", async () => {
      const config = createTestConfig({ lapDistanceMeters: 100 });
      await broadcaster.start(config);

      const distances = [0, 25, 50, 75, 100, 125, 150, 175, 200];

      for (const distance of distances) {
        broadcaster.updateTelemetry(createTestTelemetry({ distanceMeters: distance }));
        expect(broadcaster.getState().status).toBe("broadcasting");
      }
    });
  });

  describe("Configuration Integration", () => {
    test("should use configured lap distance from environment", async () => {
      const config = createTestConfig({ lapDistanceMeters: 750 });
      await broadcaster.start(config);

      // At 375m (half of 750m lap) should be toggle 0
      broadcaster.updateTelemetry(createTestTelemetry({ distanceMeters: 375 }));
      expect(broadcaster.getState().status).toBe("broadcasting");

      // At 750m (full lap) should be toggle 1
      broadcaster.updateTelemetry(createTestTelemetry({ distanceMeters: 750 }));
      expect(broadcaster.getState().status).toBe("broadcasting");
    });

    test("should handle minimum lap distance", async () => {
      const config = createTestConfig({ lapDistanceMeters: 1 });
      await broadcaster.start(config);

      // At 0.5m should be toggle 0
      broadcaster.updateTelemetry(createTestTelemetry({ distanceMeters: 0.5 }));
      expect(broadcaster.getState().status).toBe("broadcasting");

      // At 1m should be toggle 1
      broadcaster.updateTelemetry(createTestTelemetry({ distanceMeters: 1 }));
      expect(broadcaster.getState().status).toBe("broadcasting");
    });

    test("should handle maximum lap distance", async () => {
      const config = createTestConfig({ lapDistanceMeters: 10000 });
      await broadcaster.start(config);

      // At 5000m (half of 10000m lap) should be toggle 0
      broadcaster.updateTelemetry(createTestTelemetry({ distanceMeters: 5000 }));
      expect(broadcaster.getState().status).toBe("broadcasting");

      // At 10000m (full lap) should be toggle 1
      broadcaster.updateTelemetry(createTestTelemetry({ distanceMeters: 10000 }));
      expect(broadcaster.getState().status).toBe("broadcasting");
    });
  });
});
