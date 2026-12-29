import { act, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { isCaretAtEnd } from "../../rich-text";
import { EDITOR, getBusy, holdEditorCode, queryBusy } from "./held-editor";

const TEXT = "**Bring** your card";

// The form as a page that has loaded no editor code finds it.
const importForm = async () => await import("./rich-text-form");

describe("RichTextField before its editor has arrived", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.doUnmock(EDITOR);
  });

  it("shows its text formatted and busy, then the editor with the caret at the end", async () => {
    const code = holdEditorCode();
    const { LABEL, notes, renderNotes } = await importForm();

    const { isChanged, value } = renderNotes(TEXT, { autoFocus: true });

    await waitFor(() => {
      expect(getBusy().querySelector("strong")?.textContent).toBe("Bring");
    });
    expect(getBusy().textContent).toContain("Bring your card");

    await code.arrive();

    const box = await screen.findByRole("textbox", { name: LABEL });
    await waitFor(() => {
      expect(document.activeElement).toBe(box);
    });
    expect(notes().getAttribute("contenteditable")).toBe("true");
    expect(isCaretAtEnd(box)).toBe(true);
    expect(queryBusy()).toBeNull();
    expect(value()).toBe(TEXT);
    expect(isChanged()).toBe(false);
  });

  it("shows its placeholder while empty", async () => {
    holdEditorCode();
    const { PLACEHOLDER, renderNotes } = await importForm();

    renderNotes("");

    await waitFor(() => {
      expect(getBusy().textContent).toContain(PLACEHOLDER);
    });
  });

  it("leaves focus where the person has put it meanwhile", async () => {
    const code = holdEditorCode();
    const { notes, renderNotes } = await importForm();
    renderNotes(TEXT, {
      autoFocus: true,
      children: <input aria-label="Title" />,
    });
    getBusy();
    const title = screen.getByRole("textbox", { name: "Title" });
    act(() => {
      title.focus();
    });

    await code.arrive();

    await waitFor(() => {
      expect(notes().getAttribute("contenteditable")).toBe("true");
    });
    expect(document.activeElement).toBe(title);
  });

  it("opens later editors at once", async () => {
    const code = holdEditorCode();
    const { notes, renderNotes } = await importForm();
    const first = renderNotes(TEXT);
    getBusy();
    await code.arrive();
    first.unmount();

    renderNotes(TEXT);

    expect(notes().getAttribute("contenteditable")).toBe("true");
    expect(queryBusy()).toBeNull();
  });

  it("tries again the next time one is opened after failing", async () => {
    const code = holdEditorCode();
    const { notes, renderNotes } = await importForm();
    const first = renderNotes(TEXT);
    await code.fail();
    await waitFor(() => {
      expect(notes()).toBeInstanceOf(HTMLTextAreaElement);
    });
    first.unmount();
    code.recover();

    renderNotes(TEXT);
    await code.arrive();

    await waitFor(() => {
      expect(notes().getAttribute("contenteditable")).toBe("true");
    });
  });
});
