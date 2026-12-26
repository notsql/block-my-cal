import { globSync } from "node:fs";
import path from "node:path";
import type { CloudflareConfig, WorkerConfig } from "@cloudflare/vite-plugin";
import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { fumadocsMdx } from "fumadocs-mdx/vite";
import { defineConfig } from "vite";

import { ogImages } from "./og-images.ts";
import { docsDataRoute, docsRoute } from "./src/lib/shared.ts";

const EXTENSION = /\.mdx$/u;
const INDEX = /(?:^|\/)index$/u;

const contentDir = path.join(import.meta.dirname, "content/docs");

const docsPages = globSync("**/*.mdx", { cwd: contentDir }).map((file) => {
  const slug = file.replace(EXTENSION, "").replace(INDEX, "");

  return { file, slugs: slug ? slug.split("/") : [] };
});

// Renders pages in dev and during the build. The deployed site is static files only.
const renderer = {
  compatibilityDate: "2026-11-30",
  compatibilityFlags: ["nodejs_compat"],
  entrypoint: "@tanstack/react-start/server-entry",
} satisfies Partial<WorkerConfig>;

const withDevWorker = (config: CloudflareConfig): CloudflareConfig => ({
  ...config,
  worker: { ...renderer, name: config.worker.name },
});

export default defineConfig(({ command, isPreview }) => {
  const isDev = command === "serve" && !isPreview;

  return {
    server: {
      port: 4000,
    },
    plugins: [
      cloudflare({
        viteEnvironment: { name: "ssr" },
        config: isDev ? withDevWorker : undefined,
        prerenderWorker: {
          config: { ...renderer, name: "bmc-docs-prerender" },
          viteEnvironment: { name: "ssr" },
        },
      }),
      fumadocsMdx(),
      tailwindcss(),
      tanstackStart({
        prerender: {
          enabled: true,
          // Writes `rooms.html`, not `rooms/index.html`, which Cloudflare would redirect to `/rooms/`.
          autoSubfolderIndex: false,
        },
        // The crawler only follows links in HTML, so list the files nothing links to.
        pages: [
          { path: docsRoute },
          { path: "/404" },
          { path: docsDataRoute },
          { path: "/api/search" },
          { path: "/llms.txt" },
          { path: "/llms-full.txt" },
          ...docsPages.map(({ slugs }) => ({
            path: `${[docsRoute, ...slugs].join("/")}.md`,
          })),
        ],
      }),
      react(),
      ogImages(contentDir, docsPages),
    ],
    resolve: {
      tsconfigPaths: true,
      alias: {
        tslib: "tslib/tslib.es6.js",
      },
    },
  };
});
