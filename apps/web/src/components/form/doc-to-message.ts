import type { Node } from "@tiptap/pm/model";

import { JOINER } from "@/components/booking/message-markdown";

import type { Piece } from "./write-line";
import { writeLine } from "./write-line";

const LINE_BREAK = /\r\n?|\n/u;
const LINE_START = /^(?=.)/gmu;

const toPiece = ({ marks }: Node, text: string): Piece => {
  const link = marks.find(({ type }) => type.name === "link");

  return {
    bold: marks.some(({ type }) => type.name === "bold"),
    italic: marks.some(({ type }) => type.name === "italic"),
    link: link === undefined ? null : String(link.attrs.href),
    text,
  };
};

const writeParagraph = (paragraph: Node): string => {
  const lines: Piece[][] = [[]];

  for (const node of paragraph.children) {
    const [first = "", ...others] = node.isText
      ? (node.text ?? "").split(LINE_BREAK)
      : ["", ""];
    lines.at(-1)?.push(toPiece(node, first));
    lines.push(...others.map((text) => [toPiece(node, text)]));
  }

  return lines.map(writeLine).join("\n").trim();
};

// Two lists of a kind in a row would become one, so an unseen paragraph parts them.
const writeBlocks = (nodes: readonly Node[]): string => {
  const blocks: string[] = [];
  let last: Node | null = null;

  for (const node of nodes) {
    const text = writeBlock(node);

    if (text !== "") {
      const isSameList = !node.isTextblock && node.type === last?.type;
      blocks.push(...(isSameList ? [JOINER, text] : [text]));
      last = node;
    }
  }

  return blocks.join("\n\n");
};

const writeItem = (item: Node, marker: string): string => {
  const text = writeBlocks(item.children);

  if (text === "") {
    return marker;
  }

  const indented = text.replace(LINE_START, " ".repeat(marker.length + 1));
  const first = item.children.find(
    (node) => !node.isTextblock || node.textContent.trim() !== ""
  );

  // Two markers on a line could be taken for a rule.
  return first?.isTextblock
    ? `${marker}${indented.slice(marker.length)}`
    : `${marker}\n${indented}`;
};

const writeBlock = (node: Node): string => {
  if (node.isTextblock) {
    return writeParagraph(node);
  }

  const isNumbered = node.type.name === "orderedList";

  return node.children
    .map((item, index) =>
      writeItem(item, isNumbered ? `${node.attrs.start + index}.` : "-")
    )
    .join("\n");
};

// The editor's document as Markdown that shows guests the same. Lists without words are nothing.
export const docToMessage = (doc: Node): string =>
  doc.textContent.trim() === "" ? "" : writeBlocks(doc.children);
