import { serve } from "bun";

// server-side ANT config removed; frontend now manages ANT config in localStorage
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

    // /api/ant/config removed: frontend now persists ANT+ config in browser localStorage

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
