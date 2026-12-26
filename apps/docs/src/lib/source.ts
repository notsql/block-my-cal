import { llms, loader } from "fumadocs-core/source";
import { lucideIconsPlugin } from "fumadocs-core/source/lucide-icons";
import { defineDocs } from "fumadocs-mdx/macro";

import { docsRoute } from "./shared";

const TRAILING_SLASH = /\/$/u;

export const docs = defineDocs({
  dir: "content/docs",
  docs: {
    async: true,
    postprocess: {
      includeProcessedMarkdown: true,
    },
  },
});

export const source = loader({
  source: docs.toFumadocsSource(),
  baseUrl: docsRoute,
  plugins: [lucideIconsPlugin()],
});

const docsLlms = llms(source, {
  renderPage: async (page) => `# ${page.data.title} (${page.url})

${await page.data.getText("processed")}`,
});

export const serveLlms = async (request: Request) => {
  // The prerenderer requests every path with a trailing slash.
  const pathname = new URL(request.url).pathname.replace(TRAILING_SLASH, "");
  const response = await docsLlms.serve(pathname);

  return response ?? new Response(null, { status: 404 });
};
