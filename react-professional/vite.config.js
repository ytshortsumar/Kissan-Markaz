import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [tailwindcss(), react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/firebase")) return "firebase-vendor";
          if (id.includes("node_modules/leaflet")) return "leaflet-vendor";
          if (id.includes("node_modules/react-router")) return "router-vendor";
        },
      },
    },
  },
});
