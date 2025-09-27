import { describe, test, expect } from "bun:test";

import { SmartRowClient } from "../frontend/smartrow/ble";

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
      onStatus: (s) => statuses.push(s),
      onError: (e) => errors.push(String((e as any)?.message || e)),
    });

    // This should eventually resolve even if the first attempt fails
    await client.connect();

    expect(getConnectCalls()).toBeGreaterThanOrEqual(2);
    expect(statuses).toContain("connected");
  });
});
