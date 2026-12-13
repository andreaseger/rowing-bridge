import preact from "@preact/preset-vite";
import tailwindcss from "@tailwindcss/vite";
import { readFileSync } from "fs";
import { resolve } from "path";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

const pkg = JSON.parse(readFileSync(resolve(__dirname, "package.json"), "utf8")) as {
  version: string;
};

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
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
      workbox: {
        // precache the bundled fonts too, so the installed PWA works offline
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
      },
      // includeAssets: ["assets/rower.svg","assets/rowing-bridge.png"],
      manifest: {
        name: "Rowing Bridge",
        short_name: "Rowing Bridge",
        description: "FTMS/SmartRow to ANT+ Bridge for rowing machines",
        theme_color: "#001b23",
        background_color: "#001b23",
        // installed app hides the Android status and navigation bars
        display: "fullscreen",
        display_override: ["fullscreen", "standalone"],
        icons: [
          {
            src: "/assets/pwa-64x64.png",
            sizes: "64x64",
            type: "image/png",
          },
          {
            src: "/assets/pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/assets/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "/assets/maskable-icon-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      pwaAssets: {
        image: "assets/rowing-bridge.png",
        overrideManifestIcons: false,
        injectThemeColor: true,
        integration: {
          outDir: resolve(__dirname, "dist/assets/"),
          baseUrl: "/assets/",
        },
      },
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
