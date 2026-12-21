import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/three/")) return "three-core";
          if (id.includes("node_modules/three-stdlib") || id.includes("node_modules/@react-three")) return "r3f";
          if (id.includes("node_modules/react")) return "react-vendor";
        },
      },
    },
  },
});