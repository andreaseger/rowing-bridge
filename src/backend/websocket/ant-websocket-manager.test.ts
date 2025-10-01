import { test, expect, beforeEach, afterEach } from "bun:test";

import { AntWebSocketManager } from "./ant-websocket-manager";
import { AntFeBroadcaster } from "../../features/ant/broadcaster";
import type { IUsbDevice } from "../../features/ant/usb-abstraction";

// Mock USB device for testing
class MockUsbDevice implements IUsbDevice {
  private connected = false;

  async connect(): Promise<void> {
    this.connected = true;
  }

  async disconnect(): Promise<void> {
    this.connected = false;
  }

  async sendMessage(_messageId: number, _payload: number[] = []): Promise<void> {
    // Mock implementation
  }

  onMessage(_handler: (message: any) => void): void {
    // Mock implementation
  }

  removeMessageHandler(_handler: (message: any) => void): void {
    // Mock implementation
  }

  getDeviceInfo(): { vendorId: string; productId: string } | null {
    return {
      vendorId: "0x0fcf",
      productId: "0x1006",
    };
  }
}

// Mock ServerWebSocket
class MockWebSocket {
  public sentMessages: string[] = [];
  public isClosed = false;

  send(message: string) {
    if (this.isClosed) {
      throw new Error("WebSocket is closed");
    }
    this.sentMessages.push(message);
  }

  close() {
    this.isClosed = true;
  }

  getLastMessage() {
    return this.sentMessages[this.sentMessages.length - 1];
  }

  getMessageCount() {
    return this.sentMessages.length;
  }
}

// Store original environment
const originalEnv = { ...process.env };

beforeEach(() => {
  // Set up minimal ANT+ config
  process.env.ANT_NETWORK_KEY = "1234567890ABCDEF";
});

afterEach(() => {
  // Restore original environment
  process.env = { ...originalEnv };
});

test("AntWebSocketManager auto-probes ANT+ availability on startup", async () => {
  const mockUsbDevice = new MockUsbDevice();
  const broadcaster = new AntFeBroadcaster(mockUsbDevice);
  const manager = new AntWebSocketManager(broadcaster, {
    connectOnStartup: true,
  });

  await new Promise((resolve) => setTimeout(resolve, 0));

  const state = broadcaster.getState();
  expect(state.status === "connected" || state.status === "error").toBe(true);

  await manager.shutdown();
});

test("AntWebSocketManager registers and unregisters clients", () => {
  const mockUsbDevice = new MockUsbDevice();
  const broadcaster = new AntFeBroadcaster(mockUsbDevice);
  const manager = new AntWebSocketManager(broadcaster);

  const ws1 = new MockWebSocket() as any;
  const ws2 = new MockWebSocket() as any;

  // Add clients
  manager.addClient(ws1);
  manager.addClient(ws2);

  // Both clients should receive initial status
  expect(ws1.getMessageCount()).toBe(1);
  expect(ws2.getMessageCount()).toBe(1);

  // Remove one client
  manager.removeClient(ws1);

  // Cleanup
  manager.cleanup();
});

test("AntWebSocketManager sends initial status to new clients", () => {
  const mockUsbDevice = new MockUsbDevice();
  const broadcaster = new AntFeBroadcaster(mockUsbDevice);
  const manager = new AntWebSocketManager(broadcaster);

  const ws = new MockWebSocket() as any;

  manager.addClient(ws);

  expect(ws.getMessageCount()).toBe(1);

  const message = JSON.parse(ws.getLastMessage());
  expect(message.channel).toBe("server.event");
  expect(message.payload.type).toBe("ant_status");
  expect(message.payload.ant_status.status).toBe("disconnected");
  expect(message.payload.timestamp_ms).toBeDefined();

  manager.cleanup();
});

test("AntWebSocketManager handles ANT+ start command", async () => {
  const mockUsbDevice = new MockUsbDevice();
  const broadcaster = new AntFeBroadcaster(mockUsbDevice);
  const manager = new AntWebSocketManager(broadcaster);

  const ws = new MockWebSocket() as any;
  manager.addClient(ws);

  // Clear initial status message
  ws.sentMessages = [];

  const startCommand = {
    channel: "control.command" as const,
    payload: {
      type: "ant_start" as const,
      timestamp_ms: Date.now(),
    },
  };

  await manager.handleControlCommand(startCommand, ws);

  // Should receive status update after command
  expect(ws.getMessageCount()).toBeGreaterThan(0);

  const lastMessage = JSON.parse(ws.getLastMessage());
  expect(lastMessage.payload.type).toBe("ant_status");
  const status = lastMessage.payload.ant_status.status;

  if (status === "broadcasting" || status === "connected") {
    expect(lastMessage.payload.ant_status.deviceInfo).toBeDefined();
  } else {
    expect(status).toBe("error");
    expect(lastMessage.payload.ant_status.errorMessage).toBeDefined();
  }

  manager.cleanup();
});

test("AntWebSocketManager handles ANT+ stop command", async () => {
  const mockUsbDevice = new MockUsbDevice();
  const broadcaster = new AntFeBroadcaster(mockUsbDevice);
  const manager = new AntWebSocketManager(broadcaster);

  const ws = new MockWebSocket() as any;
  manager.addClient(ws);

  // Clear initial status message
  ws.sentMessages = [];

  const stopCommand = {
    channel: "control.command" as const,
    payload: {
      type: "ant_stop" as const,
      timestamp_ms: Date.now(),
    },
  };

  await manager.handleControlCommand(stopCommand, ws);

  // Should receive status update after command
  expect(ws.getMessageCount()).toBeGreaterThan(0);

  const lastMessage = JSON.parse(ws.getLastMessage());
  expect(lastMessage.payload.type).toBe("ant_status");
  expect(lastMessage.payload.ant_status.status).toBe("disconnected");

  manager.cleanup();
});

test("AntWebSocketManager handles errors gracefully", async () => {
  const mockUsbDevice = new MockUsbDevice();
  const broadcaster = new AntFeBroadcaster(mockUsbDevice);
  const manager = new AntWebSocketManager(broadcaster);

  const ws = new MockWebSocket() as any;
  manager.addClient(ws);

  // Clear initial status message
  ws.sentMessages = [];

  // Provide invalid network key to trigger error
  delete process.env.ANT_NETWORK_KEY;

  const startCommand = {
    channel: "control.command" as const,
    payload: {
      type: "ant_start" as const,
      timestamp_ms: Date.now(),
    },
  };

  await manager.handleControlCommand(startCommand, ws);

  // Should receive error status
  expect(ws.getMessageCount()).toBe(1);

  const errorMessage = JSON.parse(ws.getLastMessage());
  expect(errorMessage.payload.type).toBe("ant_status");
  expect(errorMessage.payload.ant_status.status).toBe("error");

  manager.cleanup();
});

test("AntWebSocketManager ignores unknown commands", async () => {
  const mockUsbDevice = new MockUsbDevice();
  const broadcaster = new AntFeBroadcaster(mockUsbDevice);
  const manager = new AntWebSocketManager(broadcaster);

  const ws = new MockWebSocket() as any;
  manager.addClient(ws);

  // Clear initial status message
  ws.sentMessages = [];

  const unknownCommand = {
    channel: "control.command" as const,
    payload: {
      type: "unknown_command" as any,
      timestamp_ms: Date.now(),
    },
  };

  await manager.handleControlCommand(unknownCommand, ws);

  // Should not send any status updates for unknown commands
  expect(ws.getMessageCount()).toBe(0);

  manager.cleanup();
});

test("AntWebSocketManager handles WebSocket send failures", () => {
  const mockUsbDevice = new MockUsbDevice();
  const broadcaster = new AntFeBroadcaster(mockUsbDevice);
  const manager = new AntWebSocketManager(broadcaster);

  const ws = new MockWebSocket() as any;

  // Close the WebSocket to simulate send failure
  ws.close();

  // Adding a closed WebSocket should not throw
  expect(() => manager.addClient(ws)).not.toThrow();

  manager.cleanup();
});
