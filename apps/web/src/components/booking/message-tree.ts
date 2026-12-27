import Markdown from "react-markdown";

import { escapeMarkdown } from "./escape-markdown";
import type { HtmlNode } from "./message-markdown";
import { MESSAGE_MARKDOWN } from "./message-markdown";

// A message as FormMessage reads it, before its links and looks are added.
export const messageTree = (message: string): HtmlNode[] => {
  let nodes: HtmlNode[] = [];
  const keepNodes = () => (tree: { children: HtmlNode[] }) => {
    nodes = tree.children;
  };

  Markdown({
    ...MESSAGE_MARKDOWN,
    children: escapeMarkdown(message),
    rehypePlugins: [keepNodes],
  });

  return nodes;
};
