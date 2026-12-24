import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Kept separate from vite.config.ts so tests never load the TanStack Start or Cloudflare plugins.
export default defineConfig({
  plugins: [viteReact()],
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    env: {
      VITE_GOOGLE_API_KEY: "test-key",
      VITE_GOOGLE_APP_ID: "test-app",
      VITE_SERVER_URL: "http://localhost:3000",
      VITE_WEB_URL: "https://bmc.test",
    },
    environment: "jsdom",
    include: ["tests/**/*.test.{ts,tsx}"],
    passWithNoTests: true,
    setupFiles: ["tests/setup.ts"],
  },
});
