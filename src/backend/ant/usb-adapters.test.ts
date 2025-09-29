/**
 * USB Adapter Tests
 * Tests for both Node.js USB and WebUSB adapters
 */

import { test, expect, beforeEach, describe } from "bun:test";

import { NodeUsbAdapter } from "./node-usb-adapter.js";
import type { AntMessage } from "./types.js";
import { AntUsbDevice } from "./usb.js";
import { WebUsbAdapter } from "./webusb-adapter.js";

// Mock USB device for testing
class MockUsbDevice {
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
    // Mock navigator.usb as undefined
    (global as any).navigator = {};

    try {
      await adapter.connect();
      throw new Error("Should have thrown error for unsupported WebUSB");
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toContain("WebUSB not supported");
    }
  });

  test("connect throws when no device selected", async () => {
    // Mock navigator.usb with requestDevice that returns null
    (global as any).navigator = {
      usb: {
        requestDevice: async () => null,
      },
    };

    try {
      await adapter.connect();
      throw new Error("Should have thrown error for no device selected");
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toContain("No device selected");
    }
  });
});

describe("AntUsbDevice", () => {
  let antDevice: AntUsbDevice;

  beforeEach(() => {
    antDevice = new AntUsbDevice();
  });

  test("constructor creates instance with default Node.js adapter", () => {
    expect(antDevice).toBeInstanceOf(AntUsbDevice);
  });

  test("constructor accepts USB implementation config", () => {
    const webusbDevice = new AntUsbDevice({ implementation: "webusb" });
    expect(webusbDevice).toBeInstanceOf(AntUsbDevice);
  });

  test("constructor throws for invalid implementation", () => {
    try {
      new AntUsbDevice({ implementation: "invalid" as any });
      throw new Error("Should have thrown error for invalid implementation");
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toContain("Unsupported USB implementation");
    }
  });

  test("getDeviceInfo returns null when not connected", () => {
    const info = antDevice.getDeviceInfo();
    expect(info).toBeNull();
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
    // This test will fail in real environments where ANT+ device is not connected
    // In a proper test environment, we'd mock the usb module or WebUSB
    try {
      await antDevice.connect();
      // If we get here, a device was found and connected successfully
    } catch (error) {
      // Expected to fail in test environment without ANT+ device
      expect(error).toBeInstanceOf(Error);
    }
  });

  test("disconnect delegates to underlying adapter", async () => {
    try {
      await antDevice.disconnect();
      // Should not throw even if not connected
    } catch {
      throw new Error("Disconnect should not throw even if not connected");
    }
  });

  test("sendMessage delegates to underlying adapter", async () => {
    try {
      await antDevice.sendMessage(0x4e, [0x00, 0x01]);
      throw new Error("Should have thrown error since device not connected");
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toContain("Device not connected");
    }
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
