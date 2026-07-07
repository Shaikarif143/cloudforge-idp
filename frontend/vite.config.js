import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/setupTests.js"],
  },
  server: {
    proxy: {
      // avoids CORS during local dev; backend runs on :8000
      "/api": "http://localhost:8000",
    },
  },
});
