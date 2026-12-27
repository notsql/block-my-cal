import type { ExtraProps, Options } from "react-markdown";
import remarkBreaks from "remark-breaks";

import {
  BULLETED_LIST_CLASS,
  LINK_CLASS,
  LIST_ITEM_CLASS,
  NUMBERED_LIST_CLASS,
} from "./message-classes";
import { messageParts } from "./message-parts";

type HtmlElement = NonNullable<ExtraProps["node"]>;
export type HtmlNode = HtmlElement["children"][number];

const WEB_ADDRESS = /^https?:\/\//iu;

// Never shown. Parts what Markdown would read otherwise side by side: a formatting marker from
// punctuation or another marker, and two lists.
export const JOINER = "\u2060";

export const isWebLink = (href: string): boolean =>
  WEB_ADDRESS.test(href) && URL.canParse(href);

// Markdown that messages do not support, by its name in the parser.
const UNSUPPORTED = [
  "autolink",
  "blockQuote",
  "characterReference",
  "codeFenced",
  "codeIndented",
  "codeText",
  "definition",
  "hardBreakEscape",
  "headingAtx",
  "htmlFlow",
  "htmlText",
  "setextUnderline",
  "thematicBreak",
];

const CLASS_NAMES: Partial<Record<string, string[]>> = {
  li: [LIST_ITEM_CLASS],
  ol: [NUMBERED_LIST_CLASS],
  ul: [BULLETED_LIST_CLASS],
};

const linkTo = (href: string, children: HtmlElement["children"]): HtmlNode => ({
  children,
  properties: {
    className: [LINK_CLASS],
    href,
    rel: ["noopener", "noreferrer", "nofollow"],
    target: "_blank",
  },
  tagName: "a",
  type: "element",
});

const linkAddresses = (text: string): HtmlNode[] =>
  messageParts(text).map((part) => {
    const node = { type: "text", value: part.text } as const;

    return part.isLink ? linkTo(part.text, [node]) : node;
  });

const styleNode = (node: HtmlNode): HtmlNode[] => {
  if (node.type === "text") {
    return linkAddresses(node.value.replaceAll(JOINER, ""));
  }

  if (node.type !== "element") {
    return [node];
  }

  if (node.tagName === "a") {
    const href = String(node.properties.href);

    return isWebLink(href) ? [linkTo(href, node.children)] : node.children;
  }

  return [
    {
      ...node,
      children: node.children.flatMap(styleNode),
      properties: {
        ...node.properties,
        className: CLASS_NAMES[node.tagName],
      },
    },
  ];
};

const styleMessage = () => (tree: Pick<HtmlElement, "children">) => {
  tree.children = tree.children.flatMap(styleNode);
};

// A plugin gets the parser's settings as `this`, which an arrow function cannot.
function limitSyntax(this: { data: () => object }) {
  Object.assign(this.data(), {
    micromarkExtensions: [{ disable: { null: UNSUPPORTED } }],
  });
}

export const MESSAGE_MARKDOWN = {
  rehypePlugins: [styleMessage],
  remarkPlugins: [limitSyntax, remarkBreaks],
} satisfies Options;
