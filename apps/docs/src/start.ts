import { redirect } from "@tanstack/react-router";
import {
  createCsrfMiddleware,
  createMiddleware,
  createStart,
} from "@tanstack/react-start";
import { isMarkdownPreferred } from "fumadocs-core/negotiation";

import { docsRoute } from "@/lib/shared";

// Pages already in Markdown or text form.
const RAW_PAGE = /\.(?:md|txt)$/u;

const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

const llmMiddleware = createMiddleware().server(({ next, request }) => {
  const url = new URL(request.url);

  // files like `/docs/page.md` are served by their routes
  if (
    url.pathname.startsWith(docsRoute) &&
    !RAW_PAGE.test(url.pathname) &&
    isMarkdownPreferred(request)
  ) {
    url.pathname += ".md";

    // this URL has two representations, selected by `Accept`
    throw redirect({ href: url.href, headers: { Vary: "Accept" } });
  }

  return next();
});

export const startInstance = createStart(() => ({
  requestMiddleware: [csrfMiddleware, llmMiddleware],
}));
