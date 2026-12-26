import { createIsomorphicFn } from "@tanstack/react-start";

import { docsDataRoute } from "./shared";
import { source } from "./source";

export const buildDocsData = async () => ({
  pageTree: await source.serializePageTree(source.getPageTree()),
  paths: Object.fromEntries(
    source.getPages().map((page) => [page.url, page.path])
  ),
});

type DocsData = Awaited<ReturnType<typeof buildDocsData>>;

// The browser reads the prerendered file, so changing page never needs the Worker.
export const loadDocsData = createIsomorphicFn()
  .server(buildDocsData)
  .client(async (): Promise<DocsData> => {
    const response = await fetch(docsDataRoute);
    if (!response.ok) {
      throw new Error(`[docs] failed to load ${docsDataRoute}`);
    }

    return response.json();
  });
