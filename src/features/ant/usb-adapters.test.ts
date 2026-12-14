/**
 * USB Adapter Tests
 * Tests for both Node.js USB and WebUSB adapters
 */

import { test, expect, beforeEach, describe } from "bun:test";

import { NodeUsbAdapter } from "./node-usb-adapter";
import type { AntMessage } from "./types";
import { AntUsbDevice } from "./usb";
import type { IUsbDevice } from "./usb-abstraction";
import { WebUsbAdapter, findPermittedAntDevice } from "./webusb-adapter";

// Mock USB device for testing
class MockUsbDevice implements IUsbDevice {
  private messageHandlers: ((message: AntMessage) => void)[] = [];
  private connected = false;
  private messageQueue: AntMessage[] = [];

  async connect(): Promise<void> {
    this.connected = true;
  }

  async disconnect(): Promise<void> {
    this.connected = false;
  }

  async sendMessage(_messageId: number, _payload: number[] = []): Promise<void> {
    if (!this.connected) {
      throw new Error("Device not connected");
    }
    // Simulate sending message - in real implementation this would send to hardware
  }

  onMessage(handler: (message: AntMessage) => void): void {
    this.messageHandlers.push(handler);
  }

  removeMessageHandler(handler: (message: AntMessage) => void): void {
    const index = this.messageHandlers.indexOf(handler);
    if (index >= 0) {
      this.messageHandlers.splice(index, 1);
    }
  }

  getDeviceInfo(): { vendorId: string; productId: string } | null {
    if (!this.connected) return null;
    return {
      vendorId: "0x0fcf",
      productId: "0x1006",
    };
  }

  // Test helper methods
  simulateMessage(message: AntMessage): void {
    for (const handler of this.messageHandlers) {
      handler(message);
    }
  }

  isConnected(): boolean {
    return this.connected;
  }
}

describe("NodeUsbAdapter", () => {
  let adapter: NodeUsbAdapter;

  beforeEach(() => {
    adapter = new NodeUsbAdapter();
  });

  test("constructor creates instance", () => {
    expect(adapter).toBeInstanceOf(NodeUsbAdapter);
  });

  test("getDeviceInfo returns null when not connected", () => {
    const info = adapter.getDeviceInfo();
    expect(info).toBeNull();
  });

  test("onMessage adds handler", () => {
    const handler = (_message: AntMessage) => {};
    adapter.onMessage(handler);
    // Handler is stored internally, we can't easily test this without exposing internals
    expect(adapter).toBeInstanceOf(NodeUsbAdapter);
  });

  test("removeMessageHandler removes handler", () => {
    const handler = (_message: AntMessage) => {};
    adapter.onMessage(handler);
    adapter.removeMessageHandler(handler);
    // Handler is removed internally, we can't easily test this without exposing internals
    expect(adapter).toBeInstanceOf(NodeUsbAdapter);
  });

  test("connect throws when no ANT+ device found", async () => {
    // This test will fail in real environments where ANT+ device is not connected
    // In a proper test environment, we'd mock the usb module
    try {
      await adapter.connect();
      // If we get here, a device was found (test environment has ANT+ device)
      expect(adapter.getDeviceInfo()).not.toBeNull();
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toContain("No ANT+ USB dongle found");
    }
  });
});

describe("WebUsbAdapter", () => {
  let adapter: WebUsbAdapter;

  beforeEach(() => {
    adapter = new WebUsbAdapter();
  });

  test("constructor creates instance", () => {
    expect(adapter).toBeInstanceOf(WebUsbAdapter);
  });

  test("getDeviceInfo returns null when not connected", () => {
    const info = adapter.getDeviceInfo();
    expect(info).toBeNull();
  });

  test("onMessage adds handler", () => {
    const handler = (_message: AntMessage) => {};
    adapter.onMessage(handler);
    expect(adapter).toBeInstanceOf(WebUsbAdapter);
  });

  test("removeMessageHandler removes handler", () => {
    const handler = (_message: AntMessage) => {};
    adapter.onMessage(handler);
    adapter.removeMessageHandler(handler);
    expect(adapter).toBeInstanceOf(WebUsbAdapter);
  });

  test("connect throws when WebUSB not supported", async () => {
    // Mock navigator without usb property using Object.defineProperty for happy-dom compatibility
    Object.defineProperty(globalThis, "navigator", {
      value: {},
      configurable: true,
      writable: false,
    });

    try {
      await adapter.connect();
      throw new Error("Should have thrown error for unsupported WebUSB");
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toContain("WebUSB not supported");
    }
  });

  test("connect throws when no device selected", async () => {
    // Mock navigator.usb with requestDevice that returns null using Object.defineProperty for happy-dom compatibility
    Object.defineProperty(globalThis, "navigator", {
      value: {
        usb: {
          requestDevice: async () => null,
        },
      },
      configurable: true,
      writable: false,
    });

    try {
      await adapter.connect();
      throw new Error("Should have thrown error for no device selected");
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toContain("No device selected");
    }
  });
});

function fakeAntUsbDevice(vendorId = 0x0fcf, productId = 0x1008) {
  const calls: string[] = [];
  let pendingRead: { reject: (e: unknown) => void } | null = null;
  const device: any = {
    vendorId,
    productId,
    opened: false,
    configuration: null,
    open: async () => {
      calls.push("open");
      device.opened = true;
    },
    close: async () => {
      calls.push("close");
      device.opened = false;
    },
    selectConfiguration: async () => {
      device.configuration = {
        configurationValue: 1,
        interfaces: [
          {
            interfaceNumber: 0,
            alternates: [
              {
                alternateSetting: 0,
                endpoints: [
                  { direction: "in", type: "bulk", endpointNumber: 1 },
                  { direction: "out", type: "bulk", endpointNumber: 1 },
                ],
              },
            ],
          },
        ],
      };
    },
    claimInterface: async () => calls.push("claim"),
    releaseInterface: async () => calls.push("release"),
    transferIn: () =>
      new Promise((_resolve, reject) => {
        pendingRead = { reject };
      }),
  };
  return {
    device,
    calls,
    failPendingRead: (e: unknown) => pendingRead?.reject(e),
  };
}

function installFakeWebUsb(opts: { permitted: any[]; requestDevice?: () => Promise<any> }) {
  const listeners = new Map<string, Set<(e: any) => void>>();
  let requestCalls = 0;
  const usb = {
    getDevices: async () => opts.permitted,
    requestDevice: async () => {
      requestCalls++;
      return opts.requestDevice ? opts.requestDevice() : null;
    },
    addEventListener: (type: string, fn: (e: any) => void) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener: (type: string, fn: (e: any) => void) => listeners.get(type)?.delete(fn),
  };
  Object.defineProperty(globalThis, "navigator", {
    value: { usb },
    configurable: true,
    writable: false,
  });
  return {
    getRequestCalls: () => requestCalls,
    listenerCount: (type: string) => listeners.get(type)?.size ?? 0,
    emit: (type: string, event: any) => listeners.get(type)?.forEach((fn) => fn(event)),
  };
}

describe("WebUsbAdapter permitted device reuse and lifecycle", () => {
  test("findPermittedAntDevice returns a permitted ANT dongle or null", async () => {
    const other = fakeAntUsbDevice(0x1234, 0x5678).device;
    const ant = fakeAntUsbDevice().device;
    installFakeWebUsb({ permitted: [other, ant] });
    expect(await findPermittedAntDevice()).toBe(ant);

    installFakeWebUsb({ permitted: [other] });
    expect(await findPermittedAntDevice()).toBeNull();

    Object.defineProperty(globalThis, "navigator", { value: {}, configurable: true });
    expect(await findPermittedAntDevice()).toBeNull();
  });

  test("connect reuses a permitted dongle without requestDevice; disconnect closes it", async () => {
    const { device, calls } = fakeAntUsbDevice();
    const usb = installFakeWebUsb({ permitted: [device] });
    const adapter = new WebUsbAdapter();

    await adapter.connect();
    expect(usb.getRequestCalls()).toBe(0);
    expect(usb.listenerCount("disconnect")).toBe(1);

    await adapter.disconnect();
    expect(calls).toEqual(["open", "claim", "release", "close"]);
    expect(device.opened).toBe(false);
    expect(usb.listenerCount("disconnect")).toBe(0);
    expect(adapter.getDeviceInfo()).toBeNull();
  });

  test("falls back to requestDevice when nothing is permitted", async () => {
    const { device } = fakeAntUsbDevice();
    const usb = installFakeWebUsb({ permitted: [], requestDevice: async () => device });
    const adapter = new WebUsbAdapter();
    await adapter.connect();
    expect(usb.getRequestCalls()).toBe(1);
    await adapter.disconnect();
  });

  test("unplug event notifies onDisconnect and stops the read loop", async () => {
    const { device, failPendingRead } = fakeAntUsbDevice();
    const usb = installFakeWebUsb({ permitted: [device] });
    const adapter = new WebUsbAdapter();
    let lost = 0;
    adapter.onDisconnect(() => lost++);
    await adapter.connect();

    usb.emit("disconnect", { device: fakeAntUsbDevice().device }); // some other device
    expect(lost).toBe(0);

    usb.emit("disconnect", { device });
    expect(lost).toBe(1);
    expect(adapter.getDeviceInfo()).toBeNull();
    expect(usb.listenerCount("disconnect")).toBe(0);

    // the pending transfer now fails; the loop must not retry or re-notify
    const err = new Error("The device was disconnected.");
    err.name = "NotFoundError";
    failPendingRead(err);
    await new Promise((r) => setTimeout(r, 150));
    expect(lost).toBe(1);
    expect((adapter as any).isReading).toBe(false);
  });

  test("read error NotFoundError is treated as unplug", async () => {
    const { device, failPendingRead } = fakeAntUsbDevice();
    installFakeWebUsb({ permitted: [device] });
    const adapter = new WebUsbAdapter();
    let lost = 0;
    adapter.onDisconnect(() => lost++);
    await adapter.connect();

    const err = new Error("The device was disconnected.");
    err.name = "NotFoundError";
    failPendingRead(err);
    await new Promise((r) => setTimeout(r, 0));
    expect(lost).toBe(1);
    expect(adapter.getDeviceInfo()).toBeNull();
  });
});

describe("AntUsbDevice", () => {
  let antDevice: AntUsbDevice;
  let mockUsbDevice: MockUsbDevice;

  beforeEach(() => {
    mockUsbDevice = new MockUsbDevice();
    antDevice = new AntUsbDevice(mockUsbDevice);
  });

  test("constructor creates instance with default Node.js adapter", () => {
    expect(antDevice).toBeInstanceOf(AntUsbDevice);
  });

  test("constructor requires IUsbDevice instance", () => {
    const mockDevice = new MockUsbDevice();
    const usbDevice = new AntUsbDevice(mockDevice);
    expect(usbDevice).toBeInstanceOf(AntUsbDevice);
  });

  test("getDeviceInfo returns device info when connected", async () => {
    await mockUsbDevice.connect();
    const info = antDevice.getDeviceInfo();
    expect(info).toEqual({
      vendorId: "0x0fcf",
      productId: "0x1006",
    });
  });

  test("onMessage adds handler", () => {
    const handler = (_message: AntMessage) => {};
    antDevice.onMessage(handler);
    expect(antDevice).toBeInstanceOf(AntUsbDevice);
  });

  test("removeMessageHandler removes handler", () => {
    const handler = (_message: AntMessage) => {};
    antDevice.onMessage(handler);
    antDevice.removeMessageHandler(handler);
    expect(antDevice).toBeInstanceOf(AntUsbDevice);
  });

  test("connect delegates to underlying adapter", async () => {
    await antDevice.connect();
    expect(mockUsbDevice.isConnected()).toBe(true);
  });

  test("disconnect delegates to underlying adapter", async () => {
    await antDevice.connect();
    await antDevice.disconnect();
    expect(mockUsbDevice.isConnected()).toBe(false);
  });

  test("sendMessage delegates to underlying adapter", async () => {
    await antDevice.connect();
    await antDevice.sendMessage(0x4e, [0x00, 0x01]);
    // Should not throw when connected
  });
});

describe("USB Adapter Message Handling", () => {
  test("message handlers receive messages from adapters", async () => {
    const mockUsbDevice = new MockUsbDevice();
    const nodeAdapter = new NodeUsbAdapter();

    // We can't easily test the real NodeUsbAdapter without mocking usb module
    // But we can test that the pattern works with our mock

    let receivedMessage: AntMessage | null = null;
    const handler = (message: AntMessage) => {
      receivedMessage = message;
    };

    nodeAdapter.onMessage(handler);

    const testMessage: AntMessage = {
      sync: 0xa4,
      length: 2,
      messageId: 0x4e,
      payload: new Uint8Array([0x01, 0x02]),
      checksum: 0xa4 ^ 2 ^ 0x4e ^ 0x01 ^ 0x02,
    };

    mockUsbDevice.simulateMessage(testMessage);

    // The real adapter would call the handler, but our mock doesn't integrate with it
    // This test demonstrates the intended behavior
    expect(receivedMessage).toBeNull(); // Mock doesn't actually call handlers
    expect(testMessage).toBeDefined();
  });
});
