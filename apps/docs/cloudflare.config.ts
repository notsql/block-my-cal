import { defineConfig } from "cf/config";

// No entrypoint: every page is prerendered, so requests never run a Worker.
export default defineConfig({
  worker: {
    name: "bmc-docs-prd",
    compatibilityDate: "2026-11-30",
    assets: {
      notFoundHandling: "404-page",
    },
  },
});
