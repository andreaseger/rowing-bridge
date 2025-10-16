import preact from "@preact/preset-vite";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "path";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    preact(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      devOptions: {
        enabled: true,
        resolveTempFolder: () => "../dev-dist",
        type: "module",
      },
      includeAssets: ["assets/rower.svg"],
      manifest: {
        name: "Rowing Bridge",
        short_name: "Rowing Bridge",
        description: "FTMS/SmartRow to ANT+ Bridge for rowing machines",
        theme_color: "#002b36",
        background_color: "#002b36",
      },
      pwaAssets: {
        image: "assets/rowing-bridge.png",
        overrideManifestIcons: true,
        injectThemeColor: true
      }
    }),
  ],
  root: "src",
  resolve: {
    alias: {
      "@": resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, "src/index.html"),
      },
    },
    outDir: "../dist",
    sourcemap: true,
    emptyOutDir: true,
  },
  server: {
    port: 3000,
    open: false,
  },
});
