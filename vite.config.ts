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
            src: "/pwa-64x64.png",
            sizes: "64x64",
            type: "image/png",
          },
          {
            src: "/pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "/maskable-icon-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      pwaAssets: {
        image: "public/logo.svg",
        // the logo is a full-bleed square that keeps its content inside the
        // maskable safe zone, so no extra padding or background is needed
        preset: {
          transparent: { sizes: [64, 192, 512], favicons: [[48, "favicon.ico"]], padding: 0 },
          maskable: { sizes: [512], padding: 0 },
          apple: { sizes: [180], padding: 0 },
        },
        overrideManifestIcons: false,
        injectThemeColor: true,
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
