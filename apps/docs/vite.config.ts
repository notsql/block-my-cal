import { globSync } from "node:fs";
import path from "node:path";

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

export default defineConfig({
  server: {
    port: 4000,
  },
  plugins: [
    cloudflare({ viteEnvironment: { name: "ssr" } }),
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
        { path: "/" },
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
});
