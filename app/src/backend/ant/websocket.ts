/**
 * ANT+ WebSocket Integration
 * Handles ANT+ status updates and control commands via WebSocket
 */

import type { ServerWebSocket } from "bun";

import type { AntFeBroadcaster } from "./broadcaster.js";
import { loadAntConfig } from "./config.js";
import type { AntBroadcasterState } from "./types.js";
import type { AntControlCommand, AntStatusEvent } from "../../shared/ws.js";

/**
 * ANT+ WebSocket Manager
 * Manages ANT+ status broadcasting and command handling via WebSocket
 */
type AntWebSocketManagerOptions = {
  connectOnStartup?: boolean;
  enableStatusUpdates?: boolean; // Disable by default to reduce frontend load
};

export class AntWebSocketManager {
  private broadcaster: AntFeBroadcaster;
  private connectedClients = new Set<ServerWebSocket<unknown>>();
  private statusCheckInterval: ReturnType<typeof setInterval> | null = null;
  private lastBroadcastedState: string | null = null;
  private options: AntWebSocketManagerOptions;
  private startupProbe: Promise<void> | null = null;

  constructor(broadcaster: AntFeBroadcaster, options: AntWebSocketManagerOptions = {}) {
    this.broadcaster = broadcaster;
    this.options = {
      enableStatusUpdates: false, // Disable by default to reduce frontend load
      ...options,
    };
    this.startStatusMonitoring();
    if (this.options.connectOnStartup) {
      this.startupProbe = this.probeDevice();
    }
  }

  /**
   * Registers a new WebSocket client
   */
  addClient(ws: ServerWebSocket<unknown>): void {
    this.connectedClients.add(ws);

    // Send current ANT+ status immediately to new client (only if status updates are enabled)
    if (this.options.enableStatusUpdates) {
      this.sendStatusUpdate(ws);
    }
  }

  /**
   * Removes a WebSocket client
   */
  removeClient(ws: ServerWebSocket<unknown>): void {
    this.connectedClients.delete(ws);
  }

  /**
   * Handles incoming ANT+ control commands
   */
  async handleControlCommand(
    command: AntControlCommand,
    ws: ServerWebSocket<unknown>,
  ): Promise<void> {
    const { type } = command.payload;

    try {
      switch (type) {
        case "ant_start":
          await this.handleStartCommand();
          break;
        case "ant_stop":
          await this.handleStopCommand();
          break;
        default:
          console.warn(`Unknown ANT+ command: ${type}`);
          return;
      }

      // Send updated status to all clients (always send command responses)
      this.broadcastStatusUpdate();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      console.error(`ANT+ command ${type} failed:`, errorMessage);

      // Always send error status to the requesting client (even if status updates are disabled)
      this.sendErrorStatus(ws, errorMessage);
    }
  }

  /**
   * Handles ANT+ start command
   */
  private async handleStartCommand(): Promise<void> {
    const config = loadAntConfig();
    await this.broadcaster.start(config);
    console.log("🐜 ANT+ broadcasting started via WebSocket command");
  }

  /**
   * Handles ANT+ stop command
   */
  private async handleStopCommand(): Promise<void> {
    await this.broadcaster.stop();
    console.log("🐜 ANT+ broadcasting stopped via WebSocket command");
  }

  /**
   * Starts monitoring ANT+ status for changes
   */
  private startStatusMonitoring(): void {
    // Check for status changes every 5 seconds (reduced from 1 second to reduce frontend load)
    this.statusCheckInterval = setInterval(() => {
      this.checkForStatusChanges();
    }, 5000);
  }

  /**
   * Checks if ANT+ status has changed and broadcasts updates
   */
  private checkForStatusChanges(): void {
    // Skip status updates if disabled to reduce frontend load
    if (!this.options.enableStatusUpdates) {
      return;
    }

    const currentState = this.broadcaster.getState();
    const stateString = JSON.stringify(currentState);

    if (stateString !== this.lastBroadcastedState) {
      this.lastBroadcastedState = stateString;
      this.broadcastStatusUpdate();
    }
  }

  /**
   * Broadcasts ANT+ status update to all connected clients
   */
  private broadcastStatusUpdate(): void {
    if (this.connectedClients.size === 0) return;

    const state = this.broadcaster.getState();
    const statusEvent = this.createStatusEvent(state);

    for (const client of this.connectedClients) {
      this.sendMessage(client, statusEvent);
    }
  }

  /**
   * Sends ANT+ status update to a specific client
   */
  private sendStatusUpdate(ws: ServerWebSocket<unknown>): void {
    const state = this.broadcaster.getState();
    const statusEvent = this.createStatusEvent(state);
    this.sendMessage(ws, statusEvent);
  }

  /**
   * Sends error status to a specific client
   */
  private sendErrorStatus(ws: ServerWebSocket<unknown>, errorMessage: string): void {
    const statusEvent: AntStatusEvent = {
      channel: "server.event",
      payload: {
        type: "ant_status",
        timestamp_ms: Date.now(),
        ant_status: {
          status: "error",
          errorMessage,
        },
      },
    };

    this.sendMessage(ws, statusEvent);
  }

  /**
   * Creates a status event from broadcaster state
   */
  private createStatusEvent(state: AntBroadcasterState): AntStatusEvent {
    return {
      channel: "server.event",
      payload: {
        type: "ant_status",
        timestamp_ms: Date.now(),
        ant_status: {
          status: state.status,
          deviceInfo: state.deviceInfo,
          lastBroadcast: state.lastBroadcast?.toISOString() || null,
          errorMessage: state.errorMessage,
        },
      },
    };
  }

  /**
   * Sends a message to a WebSocket client
   */
  private sendMessage(ws: ServerWebSocket<unknown>, message: AntStatusEvent): void {
    try {
      ws.send(JSON.stringify(message));
    } catch (error) {
      const messageText = error instanceof Error ? error.message : String(error);
      console.error("Failed to send ANT+ status via WebSocket:", messageText);
      // Remove client if sending fails (likely disconnected)
      this.connectedClients.delete(ws);
    }
  }

  /**
   * Enable status updates (useful for debugging)
   */
  enableStatusUpdates(): void {
    this.options.enableStatusUpdates = true;
  }

  /**
   * Disable status updates (default behavior to reduce frontend load)
   */
  disableStatusUpdates(): void {
    this.options.enableStatusUpdates = false;
  }

  /**
   * Cleanup when shutting down
   */
  cleanup(): void {
    if (this.statusCheckInterval) {
      clearInterval(this.statusCheckInterval);
      this.statusCheckInterval = null;
    }
    this.connectedClients.clear();
    this.startupProbe = null;
  }

  async shutdown(): Promise<void> {
    if (this.statusCheckInterval) {
      clearInterval(this.statusCheckInterval);
      this.statusCheckInterval = null;
    }
    this.connectedClients.clear();
    if (this.startupProbe) {
      try {
        await this.startupProbe;
      } catch {}
    }
    await this.broadcaster.stop();
  }

  private async probeDevice(): Promise<void> {
    try {
      const config = loadAntConfig();
      await this.broadcaster.connect(config);
      // Only broadcast status update if enabled
      if (this.options.enableStatusUpdates) {
        this.broadcastStatusUpdate();
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.broadcaster.setErrorState(message);
      console.error("ANT+ startup probe failed:", message);
      // Always broadcast error status updates (even if status updates are disabled)
      this.broadcastStatusUpdate();
    }
  }
}
