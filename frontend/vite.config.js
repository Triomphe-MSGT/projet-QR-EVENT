// vite.config.js
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // Alias « @ » → src (convention shadcn/ui)
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // Bibliothèques dans des fichiers séparés : mises en cache par le navigateur d'une version à l'autre
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ["react", "react-dom", "react-router-dom"],
          data: ["@tanstack/react-query", "@reduxjs/toolkit", "react-redux", "axios"],
          ui: ["@radix-ui/react-dialog", "@radix-ui/react-dropdown-menu", "@radix-ui/react-select", "@radix-ui/react-tabs", "@radix-ui/react-radio-group", "@radix-ui/react-switch", "lucide-react"],
        },
      },
    },
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: "./src/tests/setup.js",
    include: ["src/**/*.test.{js,jsx}"], // les tests Playwright (e2e/) sont lancés à part
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "json-summary", "html"],
      include: ["src/**/*.{js,jsx}"],
      exclude: ["src/**/*.test.{js,jsx}", "src/tests/**"],
    },
  },
});
