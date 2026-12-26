import { createFileRoute, notFound } from "@tanstack/react-router";
import { useFumadocsLoader } from "fumadocs-core/source/client";
import { DocsLayout } from "fumadocs-ui/layouts/docs";
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
  MarkdownCopyButton,
  ViewOptionsPopover,
} from "fumadocs-ui/layouts/docs/page";
import { Suspense, use } from "react";

import { useMDXComponents } from "@/components/mdx";
import { loadDocsData } from "@/lib/docs-data";
import { baseOptions } from "@/lib/layout.shared";
import { docsRoute, getPageImageUrl } from "@/lib/shared";
import { docs } from "@/lib/source";

export const Route = createFileRoute("/docs/$")({
  component: Page,
  loader: async ({ params }) => {
    const slugs = params._splat?.split("/").filter(Boolean) ?? [];
    const url = [docsRoute, ...slugs].join("/");
    const { pageTree, paths } = await loadDocsData();
    const path = paths[url];
    if (!path) {
      throw notFound();
    }

    await docs.getPage(path)?.preload();

    return {
      path,
      pageTree,
      markdownUrl: `${url}.md`,
      imageUrl: getPageImageUrl({ slugs }).url,
    };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [{ property: "og:image", content: loaderData.imageUrl }]
      : [],
  }),
});

function Content({ path, markdownUrl }: { path: string; markdownUrl: string }) {
  const page = docs.getPage(path);
  if (!page) {
    throw new Error(`unknown page: ${path}`);
  }

  const { toc } = use(page.load());
  const MDX = page.body;

  return (
    <DocsPage toc={toc}>
      <DocsTitle>{page.title}</DocsTitle>
      <DocsDescription>{page.description}</DocsDescription>
      <div className="-mt-4 flex flex-row items-center gap-2 border-b pb-6">
        <MarkdownCopyButton markdownUrl={markdownUrl} />
        <ViewOptionsPopover markdownUrl={markdownUrl} />
      </div>
      <DocsBody>
        <MDX components={useMDXComponents()} />
      </DocsBody>
    </DocsPage>
  );
}

function Page() {
  const { path, pageTree, markdownUrl } = useFumadocsLoader(
    Route.useLoaderData()
  );

  return (
    <DocsLayout {...baseOptions()} tree={pageTree}>
      <Suspense>
        <Content markdownUrl={markdownUrl} path={path} />
      </Suspense>
    </DocsLayout>
  );
}
