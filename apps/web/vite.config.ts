import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vite";

import { PRERENDER_HEADER, PRERENDERED_PAGES } from "./src/lib/page-shells.ts";
import { robotsTxt } from "./src/lib/robots-txt.ts";

const WEB_URL = process.env.VITE_WEB_URL;

const robotsTxtFile = (): Plugin => ({
  name: "robots-txt",
  apply: "build",
  applyToEnvironment: (environment) => environment.name === "client",
  generateBundle() {
    if (!WEB_URL) {
      throw new Error("VITE_WEB_URL is not set");
    }

    this.emitFile({
      type: "asset",
      fileName: "robots.txt",
      source: robotsTxt(WEB_URL),
    });
  },
});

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
        // A shell stands in for private pages, so only pages saved under their own path are listed.
        sitemap: { exclude: outputPath !== path },
      })),
      prerender: {
        enabled: true,
        autoStaticPathsDiscovery: false,
        crawlLinks: false,
        // Saves privacy.html, not privacy/index.html, which Cloudflare would redirect to /privacy/.
        autoSubfolderIndex: false,
      },
      sitemap: { host: WEB_URL },
    }),
    viteReact(),
    robotsTxtFile(),
  ],
});
