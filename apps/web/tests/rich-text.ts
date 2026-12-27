import { act, fireEvent } from "@testing-library/react";

const IS_MAC = /Mac|iP(?:hone|[oa]d)/u.test(navigator.platform);

// Lets the editor notice a change made to its page, as it does after each key in a browser.
const flush = async () => {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve);
    });
  });
};

const escapeHtml = (text: string): string =>
  text.replace(/&/gu, "&amp;").replace(/</gu, "&lt;").replace(/>/gu, "&gt;");

const focus = (box: HTMLElement) => {
  act(() => {
    box.focus();
  });
};

export const pressKey = (box: HTMLElement, key: string, modifiers = {}) =>
  fireEvent.keyDown(box, { key, ...modifiers });

// Ctrl, or Cmd on a Mac, with a key.
export const pressShortcut = (box: HTMLElement, key: string, modifiers = {}) =>
  pressKey(box, key, { [IS_MAC ? "metaKey" : "ctrlKey"]: true, ...modifiers });

export const selectAll = (box: HTMLElement) => {
  focus(box);
  pressShortcut(box, "a");
};

// Selects the text of the first line, as dragging over it does.
export const selectLine = (box: HTMLElement) => {
  const line = box.querySelector("p");

  if (line === null) {
    throw new Error("There is no line to select");
  }

  focus(box);
  getSelection()?.selectAllChildren(line);
  fireEvent(document, new Event("selectionchange"));
};

// Pastes over what is selected, given what the clipboard holds by its type.
export const paste = (box: HTMLElement, clipboard: Record<string, string>) => {
  fireEvent.paste(box, {
    clipboardData: {
      files: [],
      getData: (type: string) => clipboard[type] ?? "",
      items: [],
      types: Object.keys(clipboard),
    },
  });
};

// Puts text at the caret exactly as given, as if copied from the editor itself, so nothing in it
// is taken for formatting. "\n" is a line break and "\n\n" a new paragraph.
export const insertText = (box: HTMLElement, text: string) => {
  const paragraphs = text
    .split("\n\n")
    .map((lines) => escapeHtml(lines).replace(/\n/gu, "<br>"))
    .map((html, index) =>
      index === 0 ? `<p data-pm-slice="1 1 []">${html}</p>` : `<p>${html}</p>`
    );

  focus(box);
  paste(box, { "text/html": paragraphs.join(""), "text/plain": text });
};

// Puts text in place of everything there.
export const replaceText = (box: HTMLElement, text: string) => {
  selectAll(box);

  if (text === "") {
    pressKey(box, "Backspace");
    return;
  }

  insertText(box, text);
};

// Moves the caret to the start or end of the text, as a click there does.
export const placeCaret = (box: HTMLElement, at: "end" | "start") => {
  focus(box);
  getSelection()?.selectAllChildren(box);

  if (at === "start") {
    getSelection()?.collapseToStart();
  } else {
    getSelection()?.collapseToEnd();
  }
  fireEvent(document, new Event("selectionchange"));
};

// Whether the caret, with nothing selected, is after all the text.
export const isCaretAtEnd = (box: HTMLElement): boolean => {
  const selection = getSelection();

  if (
    selection === null ||
    !selection.isCollapsed ||
    !box.contains(selection.focusNode)
  ) {
    return false;
  }

  const after = document.createRange();
  after.setStart(selection.focusNode as Node, selection.focusOffset);
  after.setEnd(box, box.childNodes.length);

  return after.toString().trim() === "";
};

// Types at the caret, a key at a time, by changing the page as a browser does.
export const typeKeys = async (box: HTMLElement, text: string) => {
  focus(box);

  for (const key of text) {
    const selection = getSelection();
    const node = selection?.focusNode;

    if (!(selection && node && box.contains(node))) {
      throw new Error("There is no caret in the text");
    }

    if (node instanceof Text) {
      const { focusOffset } = selection;
      node.insertData(focusOffset, key);
      selection.collapse(node, focusOffset + 1);
    } else {
      const typed = document.createTextNode(key);
      node.insertBefore(typed, node.childNodes[selection.focusOffset] ?? null);
      selection.collapse(typed, 1);
    }
    // biome-ignore lint/performance/noAwaitInLoops: keys come one after another.
    await flush();
  }
};

// What stands in for text that is not there.
export const placeholderOf = (box: HTMLElement): string | null =>
  box.querySelector("[data-placeholder]")?.getAttribute("data-placeholder") ??
  null;
