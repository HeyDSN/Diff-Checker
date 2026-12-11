import { defineConfig } from "vite";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import { monacoPatches } from "./monaco-patches.js";
import process from "node:process";
const host = process.env.TAURI_DEV_HOST;

export default defineConfig(() => ({
  plugins: [monacoPatches(), tailwindcss(), sveltekit()],
  resolve: {
    alias: {
      // Direct access to Monaco's ESM tree, used by src/lib/monaco-entry.js.
      "monaco-esm": fileURLToPath(new URL("./node_modules/monaco-editor/esm/vs", import.meta.url)),
    },
  },
  // Classic (IIFE) worker: Chromium (WebView2 on Windows) is strict about module workers from blob URLs.
  worker: { format: /** @type {const} */ ("iife"), plugins: () => [monacoPatches()] },
  build: { chunkSizeWarningLimit: 6000 },
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || "127.0.0.1",
    hmr: host ? { protocol: "ws", host, port: 1421 } : undefined,
    watch: { ignored: ["**/src-tauri/**"] },
  },
}));
