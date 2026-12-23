import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "bmc-web-prd",
    compatibilityDate: "2026-11-30",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "./src/server.ts",
    observability: {
      enabled: true,
    },
    domains: ["cal.notdns.me"],
    env: {
      ASSETS: bindings.assets(),
    },
  },
});
