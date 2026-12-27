import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { FormMessage } from "@/components/booking/form-message";

import { visibleText } from "./message-queries";

const BREAK = "⏎";
const SPACE = new RegExp(`^[ \\t\\n${BREAK}]+$`, "u");
// What a text editor adds to its page for itself.
const EDITOR_OWN =
  ".ProseMirror-trailingBreak, .ProseMirror-separator, .ProseMirror-widget";

interface Marks {
  bold: boolean;
  italic: boolean;
  link: string | null;
}

interface Piece {
  marks: string;
  text: string;
}

const PLAIN: Marks = { bold: false, italic: false, link: null };

const marksOf = (element: Element, around: Marks): Marks => {
  if (element.matches("strong, b")) {
    return { ...around, bold: true };
  }

  if (element.matches("em, i")) {
    return { ...around, italic: true };
  }

  const href = element.getAttribute("href");

  // Guests get a link from a bare address either way, so it does not count as formatting.
  return element.matches("a") && href !== element.textContent
    ? { ...around, link: href }
    : around;
};

const nameMarks = ({ bold, italic, link }: Marks): string =>
  [bold && "bold", italic && "italic", link !== null && `link ${link}`]
    .filter(Boolean)
    .join(", ");

// One line of a text: formatted words are in brackets after what they are, as in
// "Bring [bold: your] [bold: card]". Spaces have no look of their own, so they carry no marks.
const lineOf = (pieces: Piece[]): string => {
  const merged: Piece[] = [];

  for (const { marks, text } of pieces) {
    for (const part of text.split(new RegExp(`([ \\t\\n${BREAK}]+)`, "u"))) {
      const isSpace = SPACE.test(part);
      const own = isSpace ? "" : marks;
      const last = merged.at(-1);

      if (last !== undefined && last.marks === own) {
        last.text += part;
      } else if (part !== "") {
        merged.push({ marks: own, text: part });
      }
    }
  }

  return merged
    .map(({ marks, text }) => (marks === "" ? text : `[${marks}: ${text}]`))
    .join("")
    .replace(/[ \t\n]+/gu, " ")
    .replaceAll(new RegExp(` ?${BREAK} ?`, "gu"), BREAK)
    .replace(new RegExp(`^[ ${BREAK}]+|[ ${BREAK}]+$`, "gu"), "");
};

const shapeOf = (root: Element, keepsLines: boolean): string[] => {
  const lines: string[] = [];
  let pieces: Piece[] = [];
  let marker = "";

  // An item keeps its marker for its first words, or shows it alone once it has none.
  const endLine = (isItemOver = false) => {
    const line = lineOf(pieces);
    pieces = [];

    if (line !== "" || (isItemOver && marker.trim() !== "")) {
      lines.push(`${marker}${line}`);
      marker = marker.replace(/\S/gu, " ");
    }
  };

  const visitList = (list: Element) => {
    const around = marker.replace(/\S/gu, " ");
    let number = list instanceof HTMLOListElement ? list.start : null;

    for (const item of list.children) {
      marker = `${around}${number === null ? "-" : `${number}.`} `;
      visit(item, PLAIN);
      endLine(true);
      number = number === null ? null : number + 1;
    }

    marker = around;
  };

  const visitElement = (element: Element, marks: Marks) => {
    if (element.matches(EDITOR_OWN)) {
      return;
    }

    if (element.matches("ul, ol")) {
      endLine(true);
      visitList(element);
      return;
    }

    if (element.matches("p, div")) {
      endLine();
      visit(element, marks);
      endLine();
      return;
    }

    if (element.matches("strong, b, em, i, a, span")) {
      visit(element, marksOf(element, marks));
      return;
    }

    if (element.matches("br")) {
      pieces.push({ marks: "", text: BREAK });
      return;
    }

    // Nothing else is ever made of a message.
    pieces.push({ marks: "", text: `<${element.tagName}>` });
    visit(element, marks);
  };

  const visit = (element: Element, marks: Marks) => {
    for (const node of element.childNodes) {
      if (node instanceof Text) {
        const text = keepsLines ? node.data.replaceAll("\n", BREAK) : node.data;
        pieces.push({ marks: nameMarks(marks), text });
      }

      if (node instanceof Element) {
        visitElement(node, marks);
      }
    }
  };

  visit(root, PLAIN);
  endLine();

  return lines;
};

const renderForGuests = (markdown: string): HTMLElement => {
  const page = document.createElement("div");
  page.innerHTML = renderToStaticMarkup(
    createElement(FormMessage, { message: markdown })
  );

  return page;
};

// The words, formatting, lists and line breaks guests see for what is stored, a string for each
// paragraph or list item.
export const guestShape = (markdown: string): string[] =>
  shapeOf(renderForGuests(markdown), false);

// The same of what a formatted-text editor shows.
export const editorShape = (box: HTMLElement): string[] => shapeOf(box, true);

// Only the words guests see, with "\n" for a line break and "\n\n" between paragraphs.
export const guestText = (markdown: string): string =>
  visibleText(renderForGuests(markdown));
