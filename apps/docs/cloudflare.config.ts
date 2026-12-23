import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "bmc-docs-prd",
    compatibilityDate: "2026-11-30",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "@tanstack/react-start/server-entry",
    observability: {
      enabled: true,
    },
  },
});
