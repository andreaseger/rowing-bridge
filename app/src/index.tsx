import { serve } from "bun";

import index from "./index.html";

const server = serve({
  routes: {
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

    // Serve index.html for all unmatched routes.
    "/*": index,
  },

  websocket: {
    open() {
      console.log("📡 WebSocket client connected");
    },

    message(ws, message) {
      const messageStr = message.toString();

      // Handle keep-alive ping
      if (messageStr === "ping") {
        ws.send("pong");
        return;
      }

      try {
        const data = JSON.parse(messageStr);

        if (data.channel === "telemetry.stream") {
          console.log("📊 Telemetry received:", {
            source: data.payload?.source || "unknown",
            strokeRate: data.payload?.values?.strokeRate_spm,
            power: data.payload?.values?.power_w,
            pace: data.payload?.values?.pace_s_500m,
            distance: data.payload?.values?.distance_m,
            timestamp: data.payload?.values?.timestamp_ms,
          });
        } else if (data.channel === "control.command") {
          console.log("🎮 Control command received:", data.payload);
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
