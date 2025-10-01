import { describe, test, expect } from "bun:test";

import { SmartRowClient } from "./ble";

function createFakeBle(firstConnectFails: boolean) {
  let connectCalls = 0;

  const fakeDataChar = {
    startNotifications: async () => {},
    addEventListener: (_: string, __: any) => {},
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

  const fakeDevice: any = {
    name: "SmartRow-123",
    gatt: fakeGatt,
    addEventListener: (_: string, __: any) => {},
  };

  const fakeBluetooth = {
    requestDevice: async (_: any) => fakeDevice,
    getDevices: async () => [fakeDevice],
  } as any;

  (globalThis as any).navigator = { bluetooth: fakeBluetooth } as any;

  return { getConnectCalls: () => connectCalls };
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
      strokeRate_spm: 0,
      strokeCount: 0,
      distance_m: 0,
      pace_s_500m: undefined, // 0 pace doesn't make sense for reset
      speed_ms: undefined, // 0 speed doesn't make sense for reset
      power_w: undefined, // 0 watts doesn't make sense for reset
      avgPower_w: undefined, // 0 watts doesn't make sense for reset
      energy_total_kcal: undefined, // 0 kcal doesn't make sense for reset
      avgPace_s_500m: undefined, // 0 pace doesn't make sense for reset
      work_j: 0, // work is reset to 0
      strokeLength_m: undefined, // 0 stroke length becomes undefined
      force: 0, // force is reset to 0
      elapsedTime_s: 0, // elapsed time is reset to 0
      timestamp_ms: expect.any(Number),
    });

    // Verify telemetry was emitted with reset values
    expect(telemetryReceived.strokeRate_spm).toBe(0);
    expect(telemetryReceived.strokeCount).toBe(0);
    expect(telemetryReceived.distance_m).toBe(0);
    // Zero values become undefined in telemetry mapping
    expect(telemetryReceived.power_w).toBeUndefined();
    expect(telemetryReceived.pace_s_500m).toBeUndefined();
  });

  test("SmartRowClient reset throws error when not connected", async () => {
    const client = new SmartRowClient();

    // Ensure device is not connected
    (client as any).device = null;

    // Reset should throw error
    await expect(client.reset()).rejects.toThrow("Device not connected");
  });
});
