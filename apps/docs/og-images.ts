import { readFile } from "node:fs/promises";
import path from "node:path";

import { frontmatter } from "fumadocs-core/content/md/frontmatter";
import { generateOGImage } from "fumadocs-ui/og/takumi";
import type { Plugin } from "vite";

import { appName, getPageImageUrl } from "./src/lib/shared.ts";

interface OgPage {
  file: string;
  slugs: string[];
}

// TanStack's prerenderer saves responses as text, which would corrupt an image.
export const ogImages = (contentDir: string, pages: OgPage[]): Plugin => ({
  name: "docs-og-images",
  apply: "build",
  applyToEnvironment: (environment) => environment.name === "client",
  async generateBundle() {
    await Promise.all(
      pages.map(async ({ file, slugs }) => {
        const content = await readFile(path.join(contentDir, file), "utf-8");
        const { title, description } = frontmatter(content).data as {
          title: string;
          description?: string;
        };
        const image = generateOGImage({
          title,
          description,
          site: appName,
          format: "webp",
        });

        this.emitFile({
          type: "asset",
          fileName: getPageImageUrl({ slugs }).url.slice(1),
          source: new Uint8Array(await image.arrayBuffer()),
        });
      })
    );
  },
});
