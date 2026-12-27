import type { JSONContent } from "@tiptap/core";

import type { HtmlNode } from "@/components/booking/message-markdown";
import { isWebLink, JOINER } from "@/components/booking/message-markdown";
import { messageTree } from "@/components/booking/message-tree";

type Marks = NonNullable<JSONContent["marks"]>;
type HtmlElement = Extract<HtmlNode, { type: "element" }>;

const marksOf = ({ properties, tagName }: HtmlElement): Marks => {
  const href = String(properties.href);

  if (tagName === "strong") {
    return [{ type: "bold" }];
  }

  if (tagName === "em") {
    return [{ type: "italic" }];
  }

  return tagName === "a" && isWebLink(href)
    ? [{ attrs: { href }, type: "link" }]
    : [];
};

const toInline = (node: HtmlNode, marks: Marks = []): JSONContent[] => {
  if (node.type === "text") {
    // Line breaks here are only the parser's own, between tags.
    const text = node.value.replaceAll("\n", "").replaceAll(JOINER, "");

    return text === "" ? [] : [{ marks, text, type: "text" }];
  }

  if (node.type !== "element") {
    return [];
  }

  if (node.tagName === "br") {
    return [{ type: "hardBreak" }];
  }

  // Italics may be in italics, which the editor has no use for.
  const added = marksOf(node).filter(
    (mark) => !marks.some(({ type }) => type === mark.type)
  );
  const inside = [...marks, ...added];

  return node.children.flatMap((child) => toInline(child, inside));
};

const toItem = (node: HtmlElement): JSONContent => {
  const content = toBlocks(node.children);

  // The editor's items always start with a paragraph.
  return {
    content:
      content[0]?.type === "paragraph"
        ? content
        : [{ type: "paragraph" }, ...content],
    type: "listItem",
  };
};

const toBlock = (node: HtmlNode): JSONContent | null => {
  if (node.type !== "element") {
    return null;
  }

  if (node.tagName === "p") {
    return {
      content: node.children.flatMap((child) => toInline(child)),
      type: "paragraph",
    };
  }

  if (node.tagName !== "ul" && node.tagName !== "ol") {
    return null;
  }

  const content = node.children
    .filter((child) => child.type === "element")
    .map(toItem);

  return node.tagName === "ul"
    ? { content, type: "bulletList" }
    : {
        attrs: { start: Number(node.properties.start ?? 1) },
        content,
        type: "orderedList",
      };
};

// Words straight inside a list item go in a paragraph.
const toBlocks = (nodes: HtmlNode[]): JSONContent[] => {
  const blocks: JSONContent[] = [];
  let words: JSONContent[] | null = null;

  for (const node of nodes) {
    const block = toBlock(node);
    const inline = block === null ? toInline(node) : [];

    if (block !== null) {
      blocks.push(block);
      words = null;
    } else if (words !== null) {
      words.push(...inline);
    } else if (inline.length > 0) {
      words = inline;
      blocks.push({ content: words, type: "paragraph" });
    }
  }

  return blocks;
};

// A stored message as the editor's document, showing what guests see.
export const messageToDoc = (message: string): JSONContent => {
  const content = toBlocks(messageTree(message));

  return {
    content: content.length === 0 ? [{ type: "paragraph" }] : content,
    type: "doc",
  };
};
