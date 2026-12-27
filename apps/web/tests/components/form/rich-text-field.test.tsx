import { act, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { click } from "../../click";
import {
  insertText,
  isCaretAtEnd,
  paste,
  placeCaret,
  placeholderOf,
  pressKey,
  pressShortcut,
  replaceText,
  selectLine,
  typeKeys,
} from "../../rich-text";
import { editorShape, guestShape, guestText } from "../booking/message-shape";
import { follows } from "../booking/question-queries";
import { openLinkDialog, saveLink, urlField } from "./link-dialog";
import { LABEL, notes, openNotes, PLACEHOLDER } from "./rich-text-form";

const FORMATS = ["Bold", "Italic", "Bulleted list", "Numbered list"];
const ADDRESS = "https://example.com/a_b_c";
const OTHER_ADDRESS = /mailto|\/apply|javascript/u;
const UNSUPPORTED =
  "h1, h2, h3, h4, h5, h6, blockquote, pre, code, hr, img, table, del, s, u, input";

const button = (name: string) => screen.getByRole("button", { name });

const pressed = () =>
  FORMATS.filter(
    (name) => button(name).getAttribute("aria-pressed") === "true"
  );

// Text organisers may have stored already, which may be Markdown the editor would not write.
const STORED = [
  "Welcome!",
  "# Not a heading",
  "Hi\n===",
  "Hi\n---",
  "> quote",
  "> quote\n> more",
  "`code`",
  "```js\nconst size = 1;\n```",
  "~~x~~",
  "---",
  "***",
  "___",
  "Before\n\n---\n\nAfter",
  "<b>hi</b> & a < b",
  "<div>\nHi\n</div>",
  "<!-- hi -->",
  "&amp;",
  "Fish &amp; chips &copy; 2027 &lt;b&gt;",
  "5 * 3 * 2",
  "snake_case_name",
  "**open and _open",
  "[name]",
  "[name]: https://example.com",
  "![alt](https://example.com/a.png)",
  "+ x",
  "1) x",
  "- + x",
  "| a | b |\n| - | - |\n| 1 | 2 |",
  ADDRESS,
  `Read ${ADDRESS}, then (${ADDRESS}).`,
  "<https://example.com>",
  "https://example.com/_draft_/*form*",
  `**See ${ADDRESS}**`,
  "example.com and ada@example.com",
  "[x](javascript:alert(1))",
  "[x](mailto:ada@example.com)",
  "[x](/apply)",
  "[Apply **right** *now*](https://example.com/apply)",
  "[See https://example.com/faq now](https://example.com/apply)",
  "[a_b](https://example.com/a_(b)_c?d=1&e=2#f)",
  "One\nTwo\nThree",
  "One\n\nTwo\nThree",
  "One\n\n\n\nTwo",
  "**One\nTwo**",
  "Bring:\n- a card\n- a pen\n\nThanks",
  "* a\n* b",
  "- a\n\n- b",
  "- a\n  more\n- b",
  "- a\n\n  more\n- b",
  "3. a\n4. b",
  "1. a\n1. b",
  "- a\n  1. b\n  2. c\n     - d\n- e",
  "- a\n\n1. b",
  "- **a** b\n- *c*",
  "**bold** and *italic* and _italic_",
  "***both***",
  "**a *b* c** *d **e** f*",
  "**bold**text",
  "    Indented\n  lines\nhere",
  String.raw`C:\new\*x`,
  "C:\\new\\folder\\",
  "First\\\nsecond",
  String.raw`\*not italic\* \- \[x\](/a)`,
  "1\\. x",
];

// What means something in Markdown, or in HTML, but here is only characters.
const LITERAL = [
  "1. x",
  "12. x",
  "- x",
  "* x",
  "+ x",
  "1) x",
  "# x",
  "> x",
  "*x*",
  "**x**",
  "_x_",
  "***x***",
  "`x`",
  "~~x~~",
  "---",
  "***",
  "<b>",
  "<b>x</b>",
  "&lt;",
  "&amp; & &",
  "[x]",
  "[x](https://example.com)",
  "[x](/apply)",
  "![x](https://example.com/a.png)",
  "<https://example.com>",
  "5 * 3 * 2",
  "snake_case_name",
  String.raw`C:\new\*x`,
  "x\\",
];

describe("RichTextField", () => {
  it("is a multiline textbox named by its label, with its description", async () => {
    await openNotes("Welcome!");

    const box = notes();
    expect(box.getAttribute("aria-multiline")).toBe("true");
    expect(box.getAttribute("aria-invalid")).not.toBe("true");
    expect(screen.getByText(LABEL).closest(".sr-only")).not.toBeNull();
    screen.getByText("Only you see these.");
    expect(document.activeElement).toBe(document.body);
  });

  it("has a placeholder only while empty", async () => {
    const { box } = await openNotes("");
    expect(placeholderOf(box)).toBe(PLACEHOLDER);
    expect(editorShape(box)).toEqual([]);

    insertText(box, "Welcome!");
    expect(placeholderOf(box)).toBeNull();

    replaceText(box, "");
    expect(placeholderOf(box)).toBe(PLACEHOLDER);
  });

  it.each(["", "Welcome!\n\nBring your card.", "Bring:\n- a card\n- a pen"])(
    "can take focus as it opens, at the end of its text (%j)",
    async (text) => {
      const { box } = await openNotes(text, true);

      await waitFor(() => {
        expect(document.activeElement).toBe(box);
      });
      expect(isCaretAtEnd(box)).toBe(true);
    }
  );

  describe("the buttons above it", () => {
    it("are only these, in order", async () => {
      const { box } = await openNotes("Welcome!");

      const buttons = screen.getAllByRole("button");
      expect(
        buttons.map((control) => control.getAttribute("aria-label"))
      ).toEqual([...FORMATS, "Link"]);
      expect(buttons.every((control) => follows(control, box))).toBe(true);
    });

    it.each([
      ["x", []],
      ["**x**", ["Bold"]],
      ["*x*", ["Italic"]],
      ["***x***", ["Bold", "Italic"]],
      ["- x", ["Bulleted list"]],
      ["1. **x**", ["Bold", "Numbered list"]],
    ])("show what the selection is (%s)", async (text, expected) => {
      const { box } = await openNotes(text);

      selectLine(box);

      expect(pressed()).toEqual(expected);
      for (const name of FORMATS) {
        expect(["false", "true"]).toContain(
          button(name).getAttribute("aria-pressed")
        );
      }
    });

    it.each([
      ["Bold", ["[bold: Bring] [bold: it]"]],
      ["Italic", ["[italic: Bring] [italic: it]"]],
      ["Bulleted list", ["- Bring it"]],
      ["Numbered list", ["1. Bring it"]],
    ])(
      "turn %s on and off, keeping focus in the text",
      async (name, expected) => {
        const { box, onSubmit, value } = await openNotes("Bring it");
        selectLine(box);

        click(button(name));

        expect(document.activeElement).toBe(box);
        expect(pressed()).toEqual([name]);
        expect(editorShape(box)).toEqual(expected);
        expect(guestShape(value())).toEqual(expected);

        selectLine(box);
        click(button(name));

        expect(pressed()).toEqual([]);
        expect(guestShape(value())).toEqual(["Bring it"]);
        expect(onSubmit).not.toHaveBeenCalled();
      }
    );
  });

  describe("other formatting", () => {
    it.each([
      ["underline", "u", {}],
      ["strikethrough", "s", { shiftKey: true }],
      ["code", "e", {}],
      ["a code block", "c", { altKey: true }],
      ["a quote", "b", { shiftKey: true }],
      ["a heading", "1", { altKey: true }],
      ["a smaller heading", "3", { altKey: true }],
    ])("has no shortcut for %s", async (_case, key, modifiers) => {
      const { box, value } = await openNotes("Bring it");
      selectLine(box);

      pressShortcut(box, key, modifiers);

      // Another formatting's shortcut may be the same but for Shift, so only the words are certain.
      expect(box.querySelector(UNSUPPORTED)).toBeNull();
      expect(guestText(value())).toBe("Bring it");
    });

    it.each(["# x", "### x", "> x", "``` x", "--- x", "~~x~~ y", "`x` y"])(
      "is not made by typing %s",
      async (typed) => {
        const { box, value } = await openNotes("", true);

        await typeKeys(box, typed);

        expect(box.querySelector(UNSUPPORTED)).toBeNull();
        expect(editorShape(box)).toEqual([typed]);
        expect(guestShape(value())).toEqual([typed]);
      }
    );

    it("is dropped from what is pasted, which keeps its words", async () => {
      const { box, value } = await openNotes("", true);

      paste(box, {
        "text/html":
          "<h1>Title</h1><blockquote><p>Quote</p></blockquote><pre><code>Block</code></pre><hr><p><s>Struck</s> <u>under</u> <code>inline</code> <strong>bold</strong></p><p>End<img src='https://example.com/a.png' alt=''></p>",
      });

      expect(box.querySelector(UNSUPPORTED)).toBeNull();
      const expected = [
        "Title",
        "Quote",
        "Block",
        "Struck under inline [bold: bold]",
        "End",
      ];
      expect(editorShape(box)).toEqual(expected);
      expect(guestShape(value())).toEqual(expected);
    });
  });

  describe("text already stored", () => {
    it.each(STORED)("is shown as guests see it (%j)", async (stored) => {
      const { box } = await openNotes(stored);

      expect(editorShape(box)).toEqual(guestShape(stored));
      expect(box.querySelector(UNSUPPORTED)).toBeNull();
    });

    it.each(STORED)("is left as it is until changed (%j)", async (stored) => {
      const { box, isChanged, value } = await openNotes(stored, true);

      placeCaret(box, "start");
      act(() => {
        box.blur();
      });

      expect(value()).toBe(stored);
      expect(isChanged()).toBe(false);
    });

    it.each(STORED)(
      "looks the same to guests after a line is added below (%j)",
      async (stored) => {
        const { box, isChanged, value } = await openNotes(stored);
        placeCaret(box, "end");

        pressKey(box, "Enter");
        insertText(box, "Thanks");

        const shown = editorShape(box);
        const before = guestShape(stored);
        expect(shown.slice(0, before.length)).toEqual(before);
        expect(shown.join("\n")).toContain("Thanks");
        expect(guestShape(value())).toEqual(shown);
        expect(isChanged()).toBe(true);
      }
    );

    it.each(STORED)(
      "looks the same to guests after a word is added in front (%j)",
      async (stored) => {
        const { box, value } = await openNotes(stored);
        placeCaret(box, "start");

        insertText(box, "Hello ");

        const shown = editorShape(box);
        expect(shown.join("\n")).toContain("Hello");
        expect(guestShape(value())).toEqual(shown);
      }
    );
  });

  describe("characters that look like formatting", () => {
    it.each(LITERAL)("reach guests as they are (%j)", async (text) => {
      const { box, value } = await openNotes();

      insertText(box, text);

      expect(editorShape(box)).toEqual([text]);
      expect(guestShape(value())).toEqual([text]);
    });

    it.each(LITERAL)("do so on every line (%j)", async (text) => {
      const { box, value } = await openNotes();

      insertText(box, `Read this\n${text}\n${text}\n\n${text}`);

      const expected = [`Read this⏎${text}⏎${text}`, text];
      expect(editorShape(box)).toEqual(expected);
      expect(guestShape(value())).toEqual(expected);
    });

    it.each(LITERAL)("do so in a list (%j)", async (text) => {
      const { box, value } = await openNotes("- Read this");
      placeCaret(box, "end");

      pressKey(box, "Enter");
      insertText(box, text);

      const expected = ["- Read this", `- ${text}`];
      expect(editorShape(box)).toEqual(expected);
      expect(guestShape(value())).toEqual(expected);
    });

    it.each(LITERAL)("do so when pasted as plain text (%j)", async (text) => {
      const { box, value } = await openNotes("", true);

      paste(box, { "text/plain": text });

      expect(editorShape(box)).toEqual([text]);
      expect(guestShape(value())).toEqual([text]);
    });
  });

  it("makes a new paragraph on Enter, without submitting", async () => {
    const { box, onSubmit, value } = await openNotes("Welcome!", true);

    pressKey(box, "Enter");
    insertText(box, "Bring your card.");

    expect(guestShape(value())).toEqual(["Welcome!", "Bring your card."]);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it.each(["Welcome!", "**Welcome!**", "Bring:\n\n- a card", "1. Apply"])(
    'is "" once emptied (%j)',
    async (stored) => {
      const { box, value } = await openNotes(stored);

      replaceText(box, "");

      expect(value()).toBe("");
    }
  );

  describe("web addresses", () => {
    it("stay bare when the text around them changes", async () => {
      const { box, value } = await openNotes(`Read ${ADDRESS} first`);
      placeCaret(box, "end");

      insertText(box, " please");

      expect(value()).toBe(`Read ${ADDRESS} first please`);
    });

    it.each([
      [
        "typed",
        async (box: HTMLElement) => await typeKeys(box, `${ADDRESS} x`),
      ],
      [
        "pasted",
        (box: HTMLElement) => {
          paste(box, { "text/plain": ADDRESS });
          insertText(box, " x");
        },
      ],
    ])("are saved bare when %s", async (_case, enter) => {
      const { box, value } = await openNotes("", true);

      await enter(box);

      expect(value()).toBe(`${ADDRESS} x`);
    });
  });

  describe("links", () => {
    const openSelected = async (text: string) => {
      const field = await openNotes(text);
      selectLine(field.box);

      return field;
    };

    it.each([
      ["https://example.com/apply", "https://example.com/apply"],
      ["http://example.com", "http://example.com"],
      ["example.com", "https://example.com"],
    ])("are added in a dialog (%s)", async (typed, address) => {
      const { box, onSubmit, value } = await openSelected("Apply");

      const dialog = await openLinkDialog();
      expect(screen.queryByRole("checkbox")).toBeNull();
      expect(screen.queryByText("Open in new tab")).toBeNull();
      await saveLink(dialog, typed);

      expect(screen.queryByRole("dialog")).toBeNull();
      expect(editorShape(box)).toEqual([`[link ${address}: Apply]`]);
      expect(guestShape(value())).toEqual([`[link ${address}: Apply]`]);
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it("are changed in it too", async () => {
      const { onSubmit, value } = await openSelected(
        "[Apply](https://example.com/old)"
      );

      const dialog = await openLinkDialog("Edit link");
      expect(urlField(dialog)).toHaveProperty(
        "value",
        "https://example.com/old"
      );
      expect(screen.queryByRole("checkbox")).toBeNull();
      await saveLink(dialog, "https://example.com/new");

      expect(guestShape(value())).toEqual([
        "[link https://example.com/new: Apply]",
      ]);
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it.each([
      "mailto:ada@example.com",
      "ada@example.com",
      "/apply",
      "#apply",
      "javascript:alert(1)",
      "ftp://example.com/a",
    ])("are never made to %s in the dialog", async (address) => {
      const { box, value } = await openSelected("Apply");

      await saveLink(await openLinkDialog(), address);

      expect(editorShape(box)).toEqual(["Apply"]);
      expect(value()).toBe("Apply");
    });

    it("keep only web addresses when pasted, with all the words", async () => {
      const { box, value } = await openNotes("", true);

      paste(box, {
        "text/html":
          '<p><a href="https://example.com/a">Web</a> <a href="mailto:ada@example.com">mail</a> <a href="/apply">path</a> <a href="javascript:alert(1)">script</a></p>',
      });

      const expected = ["[link https://example.com/a: Web] mail path script"];
      expect(editorShape(box)).toEqual(expected);
      expect(guestShape(value())).toEqual(expected);
      expect(value()).not.toMatch(OTHER_ADDRESS);
    });
  });
});
