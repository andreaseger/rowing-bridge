import { serve } from "bun";

import { loadAntConfig } from "./features/ant/config";
import root from "./index.html";
import replay from "./pages/replay/index.html";

const server = serve({
  routes: {
    /* eslint-disable @typescript-eslint/naming-convention */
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
    "/*": root,
    /* eslint-enable @typescript-eslint/naming-convention */
  },

  development: process.env.NODE_ENV !== "production" && {
    // Enable browser hot reloading in development
    hmr: true,

    // Echo console logs from the browser to the server
    console: true,
  },
});

console.log(`🚀 Server running at ${server.url}`);

// Graceful shutdown handler
const gracefulShutdown = async (signal: string) => {
  console.log(`\n🔻 Caught ${signal}, shutting down...`);

  try {
    // Stop the server
    await server.stop();
    console.log("✅ Server stopped successfully");
  } catch (error) {
    console.error("❌ Error stopping server:", error);
  }

  // Exit the process
  process.exit(0);
};

if (typeof process !== "undefined" && process.on) {
  process.on("SIGINT", () => gracefulShutdown("SIGINT"));
  process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
}
