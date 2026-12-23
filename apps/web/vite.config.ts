import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";

import { PRERENDER_HEADER, PRERENDERED_PAGES } from "./src/lib/page-shells.ts";

export default defineConfig({
  server: {
    port: 3001,
  },
  resolve: {
    tsconfigPaths: true,
  },
  plugins: [
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    tailwindcss(),
    tanstackStart({
      pages: PRERENDERED_PAGES.map(({ path, outputPath }) => ({
        path,
        prerender: {
          enabled: true,
          outputPath,
          headers: { [PRERENDER_HEADER]: "1" },
        },
      })),
      prerender: {
        enabled: true,
        autoStaticPathsDiscovery: false,
        crawlLinks: false,
        // Saves privacy.html, not privacy/index.html, which Cloudflare would redirect to /privacy/.
        autoSubfolderIndex: false,
      },
    }),
    viteReact(),
  ],
});
