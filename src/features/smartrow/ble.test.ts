import { describe, test, expect } from "bun:test";

import { SmartRowClient } from "./ble";

function createFakeBle(firstConnectFails: boolean) {
  let connectCalls = 0;

  const fakeDataChar = {
    startNotifications: async () => {},
    addEventListener: (_: string, _unused: any) => {},
  } as any;

  const fakeWriteChar = {
    writeValue: async (_data: Uint8Array) => {},
  } as any;

  const fakeService = {
    getCharacteristic: async (uuid: string) => {
      return uuid.includes("1235") ? fakeWriteChar : fakeDataChar;
    },
  } as any;

  const fakeServer = {
    getPrimaryService: async (_uuid: string) => fakeService,
  } as any;

  const fakeGatt = {
    connect: async () => {
      connectCalls++;
      if (firstConnectFails && connectCalls === 1) {
        throw new Error("Connection attempt failed.");
      }
      return fakeServer;
    },
    disconnect: () => {},
    connected: false,
  } as any;

  const disconnectListeners = new Set<any>();
  const fakeDevice: any = {
    name: "SmartRow-123",
    gatt: fakeGatt,
    addEventListener: (type: string, fn: any) => {
      if (type === "gattserverdisconnected") disconnectListeners.add(fn);
    },
    removeEventListener: (type: string, fn: any) => {
      if (type === "gattserverdisconnected") disconnectListeners.delete(fn);
    },
  };

  const fakeBluetooth = {
    requestDevice: async (_: any) => fakeDevice,
    getDevices: async () => [fakeDevice],
  } as any;

  // Use Object.defineProperty to set readonly navigator in happy-dom
  Object.defineProperty(globalThis, "navigator", {
    value: { bluetooth: fakeBluetooth },
    configurable: true,
    writable: false,
  });

  return {
    getConnectCalls: () => connectCalls,
    getDisconnectListenerCount: () => disconnectListeners.size,
  };
}

describe("SmartRowClient.connect reliability", () => {
  test("retries on initial connection failure and eventually connects", async () => {
    const { getConnectCalls } = createFakeBle(true);

    const statuses: string[] = [];
    const errors: string[] = [];
    const client = new SmartRowClient({
      onStatus: (s: any) => statuses.push(s),
      onError: (e: any) => errors.push(String((e as any)?.message || e)),
    });

    // This should eventually resolve even if the first attempt fails
    await client.connect();

    expect(getConnectCalls()).toBeGreaterThanOrEqual(2);
    expect(statuses).toContain("connected");
  });

  test("uses previously paired device when available", async () => {
    const { getConnectCalls } = createFakeBle(false);

    const statuses: string[] = [];
    const client = new SmartRowClient({
      onStatus: (s: any) => statuses.push(s),
    });

    await client.connect();

    // Should connect to previous device without requesting new one
    expect(getConnectCalls()).toBe(1);
    expect(statuses).toContain("connecting-previous");
    expect(statuses).toContain("connected");
  });

  test("prevents multiple simultaneous connection attempts", async () => {
    const { getConnectCalls } = createFakeBle(false);

    const client = new SmartRowClient();

    // Start first connection
    const firstConnect = client.connect();

    // Try to start second connection immediately
    await expect(client.connect()).rejects.toThrow("Connection already in progress");

    // Wait for first connection to complete
    await firstConnect;

    expect(getConnectCalls()).toBe(1);
  });
});

describe("SmartRowClient disconnect listener", () => {
  test("registers gattserverdisconnected once across reconnects and removes it on disconnect", async () => {
    const { getDisconnectListenerCount } = createFakeBle(false);
    const client = new SmartRowClient();

    await client.connect();
    expect(getDisconnectListenerCount()).toBe(1);

    await client.disconnect();
    expect(getDisconnectListenerCount()).toBe(0);

    await client.connect();
    await client.connect();
    expect(getDisconnectListenerCount()).toBe(1);
  });
});

describe("SmartRowClient reset functionality", () => {
  test("SmartRowClient reset functionality", async () => {
    let resetEventReceived = false;
    let telemetryReceived: any = null;

    const client = new SmartRowClient({
      onEvent: (text: string) => {
        if (text.includes("Device reset")) {
          resetEventReceived = true;
        }
      },
      onTelemetry: (telemetry: any) => {
        telemetryReceived = telemetry;
      },
    });

    // Mock the connection state and characteristics
    (client as any).device = { gatt: { connected: true } };
    (client as any).characteristics = new Map([["write", { writeValue: async () => {} }]]);

    // Set some non-zero values first
    (client as any).values = {
      stroke_rate: 24,
      total_strokes: 100,
      total_distance_m: 500,
      pace_inst: 120,
      speed: 250,
      watts: 180,
      watts_avg: 175,
      total_kcal: 45,
      pace_avg: 125,
      work: 1000,
      stroke_length: 120,
      force: 300,
      elapsedtime: 60,
    };

    // Call reset
    await client.reset();

    // Verify reset event was emitted
    expect(resetEventReceived).toBe(true);

    // Verify reset telemetry has correct zero/undefined values
    expect(telemetryReceived).toEqual({
      strokeRateSpm: 0,
      strokeCount: 0,
      distanceMeters: 0,
      paceSecondsPer500m: 0,
      powerWatts: 0,
      avgPowerWatts: 0,
      energyTotalKcal: 0,
      speedMetersPerSecond: 0,
      avgPaceSecondsPer500m: 0,
      workJoules: 0, // work is reset to 0
      strokeLengthMeters: 0,
      forceNewtons: 0, // force is reset to 0
      elapsedTimeSeconds: 0, // elapsed time is reset to 0
      timestampMs: expect.any(Number),
    });

    // Verify telemetry was emitted with reset values
    expect(telemetryReceived.strokeRateSpm).toBe(0);
    expect(telemetryReceived.strokeCount).toBe(0);
    expect(telemetryReceived.distanceMeters).toBe(0);
    expect(telemetryReceived.powerWatts).toBe(0);
    expect(telemetryReceived.paceSecondsPer500m).toBe(0);
  });

  test("SmartRowClient reset throws error when not connected", async () => {
    const client = new SmartRowClient();

    // Ensure device is not connected
    (client as any).device = null;

    // Reset should throw error
    await expect(client.reset()).rejects.toThrow("Device not connected");
  });
});

describe("SmartRowClient async event errors", () => {
  test("write failures while handling a notification are reported via onError", async () => {
    const errors: unknown[] = [];
    const client = new SmartRowClient({ onError: (e) => errors.push(e) }) as any;
    client.characteristics = new Map([
      [
        "write",
        {
          writeValue: async () => {
            throw new Error("GATT write failed");
          },
        },
      ],
    ]);

    const bytes = new TextEncoder().encode("KEYLOCK");
    client.onNotify({ target: { value: new DataView(bytes.buffer) } });
    await new Promise((r) => setTimeout(r, 0));

    expect(errors.length).toBe(1);
    expect((errors[0] as Error).message).toBe("GATT write failed");
  });
});
