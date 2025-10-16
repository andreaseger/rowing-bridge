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
      base: "/",
      registerType: "autoUpdate",
      devOptions: {
        enabled: true,
        resolveTempFolder: () => "../dev-dist",
        type: "module",
      },
      // includeAssets: ["assets/rower.svg","assets/rowing-bridge.png"],
      manifest: {
        name: "Rowing Bridge",
        short_name: "Rowing Bridge",
        description: "FTMS/SmartRow to ANT+ Bridge for rowing machines",
        theme_color: "#002b36",
        background_color: "#002b36",
        icons: [
          {
            "src": "/assets/pwa-64x64.png",
            "sizes": "64x64",
            "type": "image/png"
          },
          {
              "src": "/assets/pwa-192x192.png",
              "sizes": "192x192",
              "type": "image/png"
          },
          {
              "src": "/assets/pwa-512x512.png",
              "sizes": "512x512",
              "type": "image/png"
          },
          {
              "src": "/assets/maskable-icon-512x512.png",
              "sizes": "512x512",
              "type": "image/png",
              "purpose": "maskable"
          }
        ]
      },
      pwaAssets: {
        image: "assets/rowing-bridge.png",
        overrideManifestIcons: false,
        injectThemeColor: true,
        integration: {
          outDir: resolve(__dirname, "dist/assets/"),
          baseUrl: "/assets/",
        }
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
