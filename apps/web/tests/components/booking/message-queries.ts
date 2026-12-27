const KEEPS_LINE_BREAKS =
  ".whitespace-pre-line, .whitespace-pre-wrap, .whitespace-break-spaces";
const BLOCKS = new Set(["DIV", "LI", "OL", "P", "SECTION", "UL"]);

const TRAILING_SPACES = / +$/u;

// A text node with the white space a browser folds made into single spaces.
const foldedText = (node: Text): string => {
  const keepsLines = node.parentElement?.closest(KEEPS_LINE_BREAKS) ?? null;

  return node.data.replace(
    keepsLines === null ? /[ \t\n]+/gu : /[ \t]+/gu,
    " "
  );
};

// The text as a browser lays it out: "\n" is a visible line break, and "\n\n" also
// separates paragraphs. Line breaks in the source that a browser folds are spaces.
export const visibleText = (root: Element): string => {
  let text = "";

  const startLine = (breaks: number) => {
    text = text.replace(TRAILING_SPACES, "");

    while (text !== "" && !text.endsWith("\n".repeat(breaks))) {
      text += "\n";
    }
  };

  const visit = (element: Element) => {
    const isBlock = BLOCKS.has(element.tagName);

    if (isBlock) {
      const isNextParagraph =
        element.tagName === "P" &&
        element.previousElementSibling?.tagName === "P";
      startLine(isNextParagraph ? 2 : 1);
    }

    for (const node of element.childNodes) {
      if (node instanceof Text) {
        text += foldedText(node);
      } else if (node instanceof HTMLBRElement) {
        text += "\n";
      } else if (node instanceof Element && !node.hasAttribute("hidden")) {
        visit(node);
      }
    }

    if (isBlock) {
      startLine(1);
    }
  };

  visit(root);

  return text
    .replace(/ *\n */gu, "\n")
    .replace(/ +/gu, " ")
    .trim();
};

// The innermost element showing the whole of a message, which its formatting may
// split up. The text is the visible one: without markers, with its line breaks.
export const queryMessage = (
  text: string,
  inside: HTMLElement = document.body
): HTMLElement | null =>
  [...inside.querySelectorAll<HTMLElement>("*")].findLast(
    (element) =>
      element.closest("[hidden]") === null && visibleText(element) === text
  ) ?? null;

export const getMessage = (text: string, inside?: HTMLElement): HTMLElement => {
  const found = queryMessage(text, inside);

  if (found === null) {
    throw new Error(
      `The message ${JSON.stringify(text)} is not on the page, which shows ${JSON.stringify(visibleText(inside ?? document.body))}`
    );
  }

  return found;
};
