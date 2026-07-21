import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/@codemirror/lang-markdown") || id.includes("node_modules/@lezer/markdown")) return "markdown";
          if (id.includes("node_modules/@codemirror") || id.includes("node_modules/@lezer")) return "editor";
          if (id.includes("node_modules/react") || id.includes("node_modules/lucide-react")) return "ui";
        },
      },
    },
  },
  server: {
    proxy: {
      "/api": "http://localhost:8787",
    },
  },
});
