import type { ExtraProps, Options } from "react-markdown";
import remarkBreaks from "remark-breaks";

import { messageParts } from "./message-parts";

type HtmlElement = NonNullable<ExtraProps["node"]>;
type HtmlNode = HtmlElement["children"][number];

const WEB_ADDRESS = /^https?:\/\//iu;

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
  li: ["space-y-1"],
  ol: ["list-decimal", "space-y-1", "pl-6"],
  ul: ["list-disc", "space-y-1", "pl-6"],
};

const linkTo = (href: string, children: HtmlElement["children"]): HtmlNode => ({
  children,
  properties: {
    className: ["underline", "underline-offset-4", "hover:decoration-2"],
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
    return linkAddresses(node.value);
  }

  if (node.type !== "element") {
    return [node];
  }

  if (node.tagName === "a") {
    const href = String(node.properties.href);
    const isWeb = WEB_ADDRESS.test(href) && URL.canParse(href);

    return isWeb ? [linkTo(href, node.children)] : node.children;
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
