import { serve } from "bun";

import { AntWebSocketManager } from "./backend/websocket/index";
import { AntFeBroadcaster } from "./features/ant/broadcaster";
import { loadAntConfig } from "./features/ant/config";
import { createUsbAdapter } from "./features/ant/usb-factory";
import full from "./pages/full/index.html";
import replay from "./pages/replay/index.html";
import root from "./pages/root/index.html";

// Initialize ANT+ broadcaster with explicit USB adapter
async function initializeBroadcaster() {
  try {
    // Create the appropriate USB adapter for this environment
    const usbAdapter = await createUsbAdapter({ implementation: "node" });

    // Create broadcaster with the USB adapter directly
    const antBroadcaster = new AntFeBroadcaster(usbAdapter);

    return antBroadcaster;
  } catch (error) {
    console.error("Failed to initialize ANT+ broadcaster:", error);
    throw error;
  }
}

// Initialize ANT+ broadcaster and WebSocket manager
const antBroadcaster = await initializeBroadcaster();
const antWebSocketManager = new AntWebSocketManager(antBroadcaster, {
  connectOnStartup: false,
});

const server = serve({
  routes: {
    /* eslint-disable @typescript-eslint/naming-convention */
    "/ws": {
      async GET(req) {
        const success = server.upgrade(req);
        if (success) {
          // Bun automatically returns a 101 Switching Protocols
          // response, so we don't need to return anything here.
          return undefined;
        }
        return new Response("WebSocket upgrade failed", { status: 400 });
      },
    },

    "/healthz": {
      async GET(_req) {
        return Response.json({
          status: "ok",
        });
      },
    },

    "/api/ant/config": {
      async GET(_req) {
        try {
          const config = loadAntConfig();
          // Return all config values for frontend use including network key
          const hexKey = Array.from(config.networkKey, (byte) =>
            byte.toString(16).padStart(2, "0"),
          ).join("");
          return Response.json({
            deviceNumber: config.deviceNumber,
            manufacturerId: config.manufacturerId,
            productId: config.productId,
            hwRevision: config.hwRevision,
            swMain: config.swMain,
            swSupplemental: config.swSupplemental,
            networkKey: hexKey,
            lapDistanceMeters: config.lapDistanceMeters,
          });
        } catch (error) {
          console.error("Failed to load ANT+ configuration:", error);
          return new Response("Failed to load ANT+ configuration", { status: 500 });
        }
      },
    },

    "/replay": replay,
    "/full": full,
    "/*": root,
    /* eslint-enable @typescript-eslint/naming-convention */
  },

  websocket: {
    open(ws) {
      console.log("📡 WebSocket client connected");
      // Register client with ANT+ WebSocket manager for status updates
      antWebSocketManager.addClient(ws);
    },

    async message(ws, message) {
      const messageStr = message.toString();

      // Handle keep-alive ping
      if (messageStr === "ping") {
        ws.send("pong");
        return;
      }

      try {
        const data = JSON.parse(messageStr);

        if (data.channel === "telemetry.stream") {
          const telemetryValues = data.payload?.values;

          console.log("📊 Telemetry received:", {
            source: data.payload?.source || "unknown",
            strokeRate: telemetryValues?.strokeRate_spm,
            power: telemetryValues?.power_w,
            pace: telemetryValues?.pace_s_500m,
            distance: telemetryValues?.distance_m,
            timestamp: telemetryValues?.timestamp_ms,
          });

          // Update ANT+ broadcaster with telemetry data
          if (telemetryValues) {
            antBroadcaster.updateTelemetry(telemetryValues);
          }
        } else if (data.channel === "control.command") {
          // Check if it's an ANT+ command
          if (data.payload?.type?.startsWith("ant_")) {
            console.log("🐜 ANT+ command received:", data.payload);
            await antWebSocketManager.handleControlCommand(data, ws);
          } else {
            console.log("🎮 Control command received:", data.payload);
          }
        } else {
          console.log("❓ Unknown message channel:", data.channel);
        }
      } catch (error) {
        console.error("❌ Error parsing WebSocket message:", error);
        console.log("Raw message:", messageStr);
      }
    },

    close(ws, code, reason) {
      console.log("📡 WebSocket client disconnected:", { code, reason });
      // Unregister client from ANT+ WebSocket manager
      antWebSocketManager.removeClient(ws);
    },
  },

  development: process.env.NODE_ENV !== "production" && {
    // Enable browser hot reloading in development
    hmr: true,

    // Echo console logs from the browser to the server
    console: true,
  },
});

console.log(`🚀 Server running at ${server.url}`);

// Graceful shutdown for signals in development/production
async function shutdown() {
  try {
    await antWebSocketManager.shutdown();
  } catch {}
  try {
    // Bun.serve has no explicit close yet; rely on process exit
  } catch {}
}

if (typeof process !== "undefined" && process.on) {
  process.on("SIGINT", () => {
    console.log("\n🔻 Caught SIGINT, shutting down...");
    shutdown().finally(() => process.exit(0));
  });
  process.on("SIGTERM", () => {
    console.log("\n🔻 Caught SIGTERM, shutting down...");
    shutdown().finally(() => process.exit(0));
  });
}
