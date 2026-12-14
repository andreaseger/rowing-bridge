import { describe, test, expect } from "bun:test";

import { AntFeBroadcaster } from "./broadcaster";
import { ANT, DATA_PAGES, FE_STATE } from "./constants";
import type { AntMessage } from "./types";
import type { IUsbDevice } from "./usb-abstraction";

class RecordingUsbDevice implements IUsbDevice {
  connected = true;
  disconnectCalls = 0;
  sent: { messageId: number; payload: number[] }[] = [];
  private messageHandlers: ((message: AntMessage) => void)[] = [];
  private disconnectHandlers: (() => void)[] = [];

  async connect(): Promise<void> {
    this.connected = true;
  }
  async disconnect(): Promise<void> {
    this.disconnectCalls++;
    this.connected = false;
  }
  async sendMessage(messageId: number, payload: number[] = []): Promise<void> {
    if (!this.connected) throw new Error("Device not connected");
    this.sent.push({ messageId, payload });
  }
  onMessage(handler: (message: AntMessage) => void): void {
    this.messageHandlers.push(handler);
  }
  removeMessageHandler(): void {}
  getDeviceInfo() {
    return this.connected ? { vendorId: "0x0fcf", productId: "0x1008" } : null;
  }
  onDisconnect(handler: () => void): void {
    this.disconnectHandlers.push(handler);
  }

  receive(messageId: number, payload: number[]): void {
    const message: AntMessage = {
      sync: ANT.SYNC,
      length: payload.length,
      messageId,
      payload: new Uint8Array(payload),
      checksum: 0,
    };
    for (const h of this.messageHandlers) h(message);
  }
  unplug(): void {
    this.connected = false;
    for (const h of this.disconnectHandlers) h();
  }
  broadcastPages(): number[][] {
    return this.sent
      .filter((m) => m.messageId === ANT.BROADCAST_DATA)
      .map((m) => m.payload.slice(1));
  }
}

function setup(status: "connected" | "broadcasting" | "error") {
  const usb = new RecordingUsbDevice();
  const b = new AntFeBroadcaster(usb);
  (b as any).state.status = status;
  return { usb, b, priv: b as any };
}

// Common Page 70 as received from the dongle: [channel, 8 data bytes]
function requestPage(page: number, transmissionResponse: number): number[] {
  return [ANT.CHANNEL_NUMBER, 0x46, 0xff, 0xff, 0xff, 0xff, transmissionResponse, page, 0x01];
}

describe("AntFeBroadcaster page 70 requests", () => {
  test("responds with the requested page the requested number of times, interleaved", async () => {
    const { usb, priv } = setup("broadcasting");
    usb.receive(ANT.ACK_DATA, requestPage(DATA_PAGES.FE_CAPABILITIES, 0x02));

    for (let i = 0; i < 6; i++) await priv.broadcastTick();

    const pages = usb.broadcastPages().map((p) => p[0]);
    expect(pages).toEqual([
      DATA_PAGES.FE_CAPABILITIES,
      DATA_PAGES.GENERAL_FE_DATA,
      DATA_PAGES.FE_CAPABILITIES,
      DATA_PAGES.GENERAL_FE_DATA,
      DATA_PAGES.GENERAL_FE_DATA,
      DATA_PAGES.GENERAL_FE_DATA,
    ]);
  });

  test("supports pages 80/81, ignores unknown pages", async () => {
    const { usb, priv } = setup("broadcasting");
    usb.receive(ANT.ACK_DATA, requestPage(0x99, 0x01));
    usb.receive(ANT.ACK_DATA, requestPage(DATA_PAGES.PRODUCT_INFO, 0x01));
    usb.receive(ANT.BROADCAST_DATA, requestPage(DATA_PAGES.MANUFACTURER_ID, 0x81));

    for (let i = 0; i < 4; i++) await priv.broadcastTick();

    const pages = usb.broadcastPages().map((p) => p[0]);
    expect(pages.filter((p) => p === DATA_PAGES.PRODUCT_INFO).length).toBe(1);
    expect(pages.filter((p) => p === DATA_PAGES.MANUFACTURER_ID).length).toBe(1);
    expect(pages).not.toContain(0x99);
  });
});

describe("AntFeBroadcaster stop", () => {
  for (const status of ["connected", "error"] as const) {
    test(`releases the dongle in "${status}" state`, async () => {
      const { usb, b } = setup(status);
      await b.stop();
      expect(usb.sent.map((m) => m.messageId)).toEqual([ANT.CLOSE_CHANNEL, ANT.UNASSIGN_CHANNEL]);
      expect(usb.disconnectCalls).toBe(1);
      expect(b.getState().status).toBe("disconnected");
    });
  }

  test("broadcasts FE state FINISHED before closing", async () => {
    const { usb, b, priv } = setup("broadcasting");
    priv.finishBroadcastMs = 300;
    priv.feModel.feState = FE_STATE.IN_USE;
    priv.startBroadcastLoop();

    await b.stop();

    const pages = usb.broadcastPages();
    expect(pages.length).toBeGreaterThan(0);
    expect(pages.at(-1)![7]! >> 4).toBe(FE_STATE.FINISHED);
    expect(usb.sent.at(-1)!.messageId).toBe(ANT.UNASSIGN_CHANNEL);
    expect(usb.disconnectCalls).toBe(1);
  });

  test("does not block on a closed channel", async () => {
    const { usb, b } = setup("error");
    usb.sendMessage = async () => {
      throw new Error("transfer failed");
    };
    await b.stop();
    expect(usb.disconnectCalls).toBe(1);
  });
});

test("dongle unplug stops broadcasting and reports an error status", () => {
  const { usb, b, priv } = setup("broadcasting");
  priv.startBroadcastLoop();
  const states: string[] = [];
  b.onStatusChange((s) => states.push(`${s.status}:${s.errorMessage}`));

  usb.unplug();

  expect(priv.broadcastTimer).toBeNull();
  expect(states).toEqual(["error:ANT+ USB dongle disconnected"]);
});
